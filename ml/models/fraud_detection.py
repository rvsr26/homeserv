from sklearn.ensemble import IsolationForest
import numpy as np

# Simplified fraud detection using Isolation Forest
# In production: train on real historical data with more features

class FraudDetector:
    def __init__(self):
        # Generate synthetic "normal" training data
        rng = np.random.RandomState(42)
        normal_data = np.column_stack([
            rng.uniform(0, 20, 500),    # bookingCount
            rng.uniform(0, 30, 500),    # reviewCount
            rng.uniform(0, 0.15, 500),  # cancelRate
            rng.uniform(100, 2000, 500),# avgSpend
        ])
        self.model = IsolationForest(contamination=0.05, random_state=42)
        self.model.fit(normal_data)

    def predict(self, features: dict) -> dict:
        X = np.array([[
            features.get('bookingCount', 0),
            features.get('reviewCount', 0),
            features.get('cancelRate', 0),
            features.get('avgSpend', 0),
        ]])
        score = self.model.decision_function(X)[0]
        prediction = self.model.predict(X)[0]  # -1 = anomaly, 1 = normal

        is_fraud = prediction == -1
        confidence = round(min(100, max(0, (1 - (score + 0.5)) * 100)), 1)

        flags = []
        if features.get('cancelRate', 0) > 0.4:
            flags.append('High cancellation rate')
        if features.get('reviewCount', 0) > features.get('bookingCount', 0) * 1.5:
            flags.append('Suspicious review count')
        if features.get('bookingCount', 0) > 50 and features.get('cancelRate', 0) > 0.3:
            flags.append('Repeated cancellation pattern')

        return {
            'isSuspicious': is_fraud,
            'riskScore': confidence,
            'riskLevel': 'high' if confidence > 70 else 'medium' if confidence > 40 else 'low',
            'flags': flags,
        }

_detector = FraudDetector()

def check_fraud(features: dict) -> dict:
    return _detector.predict(features)


# Update: optimization and refinement