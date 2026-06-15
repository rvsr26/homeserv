from datetime import datetime, timedelta
import random
import math

# Seasonal demand patterns (month -> demand multiplier)
SEASONAL_PATTERNS = {
    'electrician': {1:0.9,2:0.85,3:0.95,4:1.0,5:1.1,6:1.2,7:1.1,8:1.0,9:0.9,10:0.95,11:1.0,12:1.1},
    'plumber':     {1:1.2,2:1.1,3:1.0,4:0.9,5:0.95,6:1.1,7:1.2,8:1.1,9:1.0,10:0.9,11:0.85,12:1.0},
    'ac-repair':   {1:0.4,2:0.5,3:0.9,4:1.3,5:1.8,6:2.0,7:1.9,8:1.7,9:1.2,10:0.7,11:0.5,12:0.4},
}

# Day-of-week patterns (0=Monday .. 6=Sunday)
DOW_PATTERNS = [1.0, 1.1, 1.05, 1.0, 1.15, 1.4, 1.3]

# Hour patterns (peak hours 9am-12pm and 6pm-9pm)
HOUR_PATTERNS = {h: 0.5 for h in range(24)}
for h in range(9, 12): HOUR_PATTERNS[h] = 1.4
for h in range(12, 14): HOUR_PATTERNS[h] = 1.1
for h in range(17, 21): HOUR_PATTERNS[h] = 1.5

BASE_DAILY_DEMAND = {
    'electrician': 85,
    'plumber': 72,
    'ac-repair': 120,
}

def forecast_demand(service_id: str, days: int = 7) -> dict:
    """
    Forecast daily demand for the next N days using:
    - Seasonal multiplier (monthly pattern)
    - Day-of-week multiplier
    - Random noise (±10%)
    """
    key = service_id.lower()
    seasonal = SEASONAL_PATTERNS.get(key, {m: 1.0 for m in range(1, 13)})
    base = BASE_DAILY_DEMAND.get(key, 50)

    today = datetime.now()
    forecast = []

    for i in range(days):
        date = today + timedelta(days=i)
        month_mult = seasonal.get(date.month, 1.0)
        dow_mult = DOW_PATTERNS[date.weekday()]
        noise = random.uniform(0.9, 1.1)
        predicted = round(base * month_mult * dow_mult * noise)

        forecast.append({
            'date': date.strftime('%Y-%m-%d'),
            'dayOfWeek': date.strftime('%A'),
            'predictedDemand': predicted,
            'seasonalMultiplier': month_mult,
            'isHighDemand': predicted > base * 1.3,
        })

    avg_demand = sum(f['predictedDemand'] for f in forecast) / len(forecast)
    return {
        'serviceId': service_id,
        'forecastDays': days,
        'forecast': forecast,
        'avgPredictedDemand': round(avg_demand, 1),
        'peakDay': max(forecast, key=lambda x: x['predictedDemand'])['date'],
    }


# Update: optimization and refinement

# Update: optimization and refinement