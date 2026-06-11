from datetime import datetime

# Base multipliers by hour of day (supply-demand ratio approximation)
HOUR_MULTIPLIERS = {
    0:0.9, 1:0.9, 2:0.9, 3:0.9, 4:0.9, 5:0.9,
    6:1.0, 7:1.0, 8:1.05, 9:1.1, 10:1.15, 11:1.2,
    12:1.1, 13:1.05, 14:1.0, 15:1.0, 16:1.05, 17:1.2,
    18:1.3, 19:1.35, 20:1.3, 21:1.2, 22:1.1, 23:1.0,
}

WEEKEND_SURCHARGE = 1.15   # weekends are busier
IMMEDIATE_SURCHARGE = 1.25  # immediate booking
MAX_MULTIPLIER = 2.0
MIN_MULTIPLIER = 0.9

def get_dynamic_price(service_id: str, is_immediate: bool = False) -> dict:
    """
    Compute a dynamic price multiplier based on:
    - Time of day (peak hours = higher)
    - Day of week (weekends = higher)
    - Immediate booking flag
    
    In production: Factor in real-time available worker count vs open bookings.
    """
    now = datetime.now()
    hour_mult = HOUR_MULTIPLIERS.get(now.hour, 1.0)
    dow_mult = WEEKEND_SURCHARGE if now.weekday() >= 5 else 1.0
    immediate_mult = IMMEDIATE_SURCHARGE if is_immediate else 1.0

    final = hour_mult * dow_mult * immediate_mult
    final = max(MIN_MULTIPLIER, min(MAX_MULTIPLIER, final))
    final = round(final, 2)

    surge_label = None
    if final >= 1.5:
        surge_label = 'High Demand'
    elif final >= 1.2:
        surge_label = 'Moderate Surge'

    return {
        'serviceId': service_id,
        'multiplier': final,
        'surgeLabel': surge_label,
        'isSurge': final > 1.0,
        'breakdown': {
            'hourMultiplier': hour_mult,
            'dowMultiplier': dow_mult,
            'immediateMultiplier': immediate_mult,
        }
    }


# Update: optimization and refinement