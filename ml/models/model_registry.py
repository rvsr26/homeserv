"""Local fallback model registry when MLflow is unavailable."""

import os
import mlflow
import mlflow.sklearn
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import GradientBoostingRegressor

MLFLOW_TRACKING_URI = os.getenv('MLFLOW_TRACKING_URI', 'http://mlflow:5001')
mlflow.set_tracking_uri(MLFLOW_TRACKING_URI)

_cached_model = None


def get_production_model(model_name: str = "homeserv-pricing"):
    """Load the current production model from MLflow registry."""
    global _cached_model
    
    if _cached_model is not None:
        return _cached_model
    
    try:
        model_uri = f"models:/{model_name}@production"
        _cached_model = mlflow.sklearn.load_model(model_uri)
        print(f"[ModelRegistry] Loaded production model: {model_name}")
        return _cached_model
    except Exception as e:
        print(f"[ModelRegistry] Could not load model from MLflow: {e}")
        # Return a simple fallback model
        return _get_fallback_model()


def _get_fallback_model():
    """Simple rule-based fallback when no ML model is available."""
    class FallbackPricingModel:
        def predict(self, X):
            # Rule: peak hours (9-21) get 1.2x, weekends 1.15x, immediate 1.25x
            import numpy as np
            multipliers = []
            for row in X:
                hour, dow, is_weekend, is_peak, is_immediate, base = row
                mult = 1.0
                if is_peak: mult *= 1.2
                if is_weekend: mult *= 1.15
                if is_immediate: mult *= 1.25
                multipliers.append(min(mult, 2.0))
            return np.array(multipliers)
    
    return FallbackPricingModel()


def invalidate_cache():
    """Force reload of model on next request (call after model promotion)."""
    global _cached_model
    _cached_model = None



# Update: optimization and refinement