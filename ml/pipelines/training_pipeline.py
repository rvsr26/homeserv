"""
MLflow Training Pipeline for homeserv ML Service.
Automates model training, evaluation, and promotion.

Run manually: python pipelines/training_pipeline.py
Run via cron: 0 2 * * 0  (weekly at 2 AM Sunday)
"""

import os
import sys
import json
import mlflow
import mlflow.sklearn
import numpy as np
import pandas as pd
from datetime import datetime, timedelta
from pymongo import MongoClient
from sklearn.ensemble import GradientBoostingRegressor, IsolationForest
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.metrics import mean_absolute_error, r2_score

# ─── Configuration ────────────────────────────────────────────────────────────
MLFLOW_TRACKING_URI = os.getenv('MLFLOW_TRACKING_URI', 'http://mlflow:5001')
MONGO_URI = os.getenv('MONGO_URI', 'mongodb://localhost:27017/homeserv')
IMPROVEMENT_THRESHOLD = 0.02  # Promote if MAE improves by > 2%

mlflow.set_tracking_uri(MLFLOW_TRACKING_URI)
mlflow.set_experiment("homeserv-pricing-model")


# ─── Data Ingestion ───────────────────────────────────────────────────────────
def ingest_booking_data(days_back=90):
    """Pull booking data from MongoDB for training."""
    print(f"[Pipeline] Ingesting last {days_back} days of booking data...")
    
    client = MongoClient(MONGO_URI)
    db = client.get_default_database()
    
    cutoff = datetime.utcnow() - timedelta(days=days_back)
    
    bookings = list(db.bookings.find(
        {
            "status": "completed",
            "createdAt": {"$gte": cutoff},
            "totalAmount": {"$gt": 0}
        },
        {
            "totalAmount": 1, "baseAmount": 1, "dynamicMultiplier": 1,
            "isImmediate": 1, "scheduledAt": 1, "createdAt": 1,
            "serviceId": 1, "address.city": 1
        }
    ).limit(50000))
    
    client.close()
    print(f"[Pipeline] Retrieved {len(bookings)} completed bookings")
    return pd.DataFrame(bookings)


# ─── Feature Engineering ──────────────────────────────────────────────────────
def engineer_features(df):
    """Transform raw bookings into model features."""
    if df.empty:
        raise ValueError("No data available for training")
    
    df = df.copy()
    df['scheduledAt'] = pd.to_datetime(df['scheduledAt'])
    df['hour_of_day'] = df['scheduledAt'].dt.hour
    df['day_of_week'] = df['scheduledAt'].dt.dayofweek
    df['is_weekend'] = df['day_of_week'].isin([5, 6]).astype(int)
    df['is_peak_hour'] = df['hour_of_day'].isin(range(9, 21)).astype(int)
    df['is_immediate'] = df['isImmediate'].fillna(False).astype(int)
    
    feature_cols = ['hour_of_day', 'day_of_week', 'is_weekend', 'is_peak_hour', 'is_immediate', 'baseAmount']
    target_col = 'dynamicMultiplier'
    
    df = df.dropna(subset=feature_cols + [target_col])
    
    X = df[feature_cols].values
    y = df[target_col].clip(0.8, 3.0).values  # Reasonable multiplier bounds
    
    return X, y, feature_cols


# ─── Model Training ───────────────────────────────────────────────────────────
def train_pricing_model(X, y):
    """Train gradient boosting model for dynamic pricing."""
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
    
    pipeline = Pipeline([
        ('scaler', StandardScaler()),
        ('model', GradientBoostingRegressor(
            n_estimators=200,
            learning_rate=0.05,
            max_depth=4,
            subsample=0.8,
            random_state=42
        ))
    ])
    
    # Cross-validation
    cv_scores = cross_val_score(pipeline, X_train, y_train, cv=5, scoring='neg_mean_absolute_error')
    
    # Final fit
    pipeline.fit(X_train, y_train)
    
    # Evaluation
    y_pred = pipeline.predict(X_test)
    mae = mean_absolute_error(y_test, y_pred)
    r2 = r2_score(y_test, y_pred)
    
    return pipeline, {
        'mae': mae,
        'r2': r2,
        'cv_mae_mean': -cv_scores.mean(),
        'cv_mae_std': cv_scores.std(),
        'train_size': len(X_train),
        'test_size': len(X_test),
    }


# ─── Main Pipeline ────────────────────────────────────────────────────────────
def run_pipeline():
    print(f"\n{'='*50}")
    print(f"[Pipeline] Starting training run: {datetime.utcnow().isoformat()}")
    print(f"{'='*50}\n")
    
    with mlflow.start_run(run_name=f"pricing-{datetime.utcnow().strftime('%Y%m%d-%H%M')}") as run:
        # 1. Ingest
        df = ingest_booking_data(days_back=90)
        mlflow.log_param("training_days", 90)
        mlflow.log_param("total_records", len(df))
        
        # 2. Feature engineering
        X, y, feature_cols = engineer_features(df)
        mlflow.log_param("features", json.dumps(feature_cols))
        
        # 3. Train
        model, metrics = train_pricing_model(X, y)
        
        # 4. Log metrics
        mlflow.log_metrics(metrics)
        print(f"[Pipeline] Metrics: MAE={metrics['mae']:.4f}, R²={metrics['r2']:.4f}")
        
        # 5. Log model
        mlflow.sklearn.log_model(model, "pricing_model")
        print(f"[Pipeline] Model logged: run_id={run.info.run_id}")
        
        # 6. Evaluate against production model
        client = mlflow.tracking.MlflowClient()
        try:
            prod_model = client.get_model_version_by_alias("homeserv-pricing", "production")
            prod_run = client.get_run(prod_model.run_id)
            prod_mae = prod_run.data.metrics.get('mae', float('inf'))
            
            improvement = (prod_mae - metrics['mae']) / prod_mae
            print(f"[Pipeline] Improvement over production: {improvement:.2%}")
            
            if improvement > IMPROVEMENT_THRESHOLD:
                # Promote new model to production
                model_uri = f"runs:/{run.info.run_id}/pricing_model"
                registered = mlflow.register_model(model_uri, "homeserv-pricing")
                client.set_registered_model_alias("homeserv-pricing", "production", registered.version)
                print(f"[Pipeline] ✅ New model promoted to production (v{registered.version})")
            else:
                print(f"[Pipeline] 📊 New model not promoted (improvement {improvement:.2%} < threshold {IMPROVEMENT_THRESHOLD:.2%})")
        
        except Exception as e:
            # No production model yet — promote this as the first one
            print(f"[Pipeline] First model — registering as production: {e}")
            model_uri = f"runs:/{run.info.run_id}/pricing_model"
            registered = mlflow.register_model(model_uri, "homeserv-pricing")
            client.set_registered_model_alias("homeserv-pricing", "production", registered.version)
            print(f"[Pipeline] ✅ First model registered (v{registered.version})")
        
        print(f"\n[Pipeline] Run complete: {run.info.run_id}")
        return run.info.run_id


if __name__ == "__main__":
    run_id = run_pipeline()
    sys.exit(0)



# Update: optimization and refinement