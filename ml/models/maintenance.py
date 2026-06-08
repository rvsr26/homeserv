from datetime import datetime, timedelta
import random

# Mock maintenance prediction logic
# In a real app, this would use a model trained on past booking intervals
SERVICE_INTERVALS = {
    "ac-repair": 180,  # 6 months
    "water-purifier": 90,  # 3 months
    "cleaning": 30,  # 1 month
    "electrician": 365,  # 1 year
}

def predict_next_service(service_slug: str, last_service_date: str) -> dict:
    try:
        last_date = datetime.fromisoformat(last_service_date.replace('Z', '+00:00'))
    except:
        last_date = datetime.now()

    interval = SERVICE_INTERVALS.get(service_slug, 180)
    
    # Add some "machine learning" randomness (± 10 days)
    adjustment = random.randint(-10, 10)
    prediction_days = interval + adjustment
    
    next_date = last_date + timedelta(days=prediction_days)
    is_due = datetime.now() > (next_date - timedelta(days=7)) # Alert 7 days before
    
    return {
        "service_slug": service_slug,
        "last_service_date": last_service_date,
        "predicted_next_date": next_date.isoformat(),
        "days_until_due": (next_date - datetime.now()).days,
        "is_due_soon": is_due,
        "confidence": 0.85
    }
