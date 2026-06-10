import re
from typing import Dict, List

# Keyword-to-service mapping for MVP (electrician, plumber, AC repair)
SERVICE_KEYWORDS: Dict[str, List[str]] = {
    'electrician': [
        'electricity', 'electric', 'wire', 'wiring', 'switch', 'socket', 'plug',
        'fan', 'light', 'bulb', 'fuse', 'mcb', 'circuit', 'short circuit',
        'power cut', 'no power', 'sparking', 'shock', 'voltage', 'meter',
        'inverter', 'power backup', 'generator',
    ],
    'plumber': [
        'pipe', 'tap', 'faucet', 'leak', 'leaking', 'water', 'drain', 'drainage',
        'clog', 'block', 'blockage', 'toilet', 'flush', 'bathroom', 'basin',
        'sink', 'geyser', 'water heater', 'overhead tank', 'pump',
        'bore well', 'sewage', 'sewer', 'overflow',
    ],
    'ac-repair': [
        'ac', 'air conditioner', 'air conditioning', 'cooling', 'cool',
        'not cooling', 'no cooling', 'gas', 'refrigerant', 'compressor',
        'remote', 'indoor unit', 'outdoor unit', 'split ac', 'window ac',
        'humid', 'noise', 'dripping water', 'filter', 'clean',
    ],
}

SERVICE_META = {
    'electrician': { 'name': 'Electrician', 'icon': '⚡', 'slug': 'electrician' },
    'plumber': { 'name': 'Plumber', 'icon': '🔧', 'slug': 'plumber' },
    'ac-repair': { 'name': 'AC Repair & Service', 'icon': '❄️', 'slug': 'ac-repair' },
}

def diagnose_problem(text: str) -> dict:
    """
    Given a natural language problem description, returns the best matching service.
    Uses keyword frequency scoring.
    """
    lower_text = text.lower()
    lower_text = re.sub(r"[^\w\s]", " ", lower_text)
    words = set(lower_text.split())

    scores = {}
    for service_id, keywords in SERVICE_KEYWORDS.items():
        score = 0
        matched_keywords = []
        for kw in keywords:
            if kw in lower_text:
                score += 2 if ' ' in kw else 1  # multi-word phrase scores higher
                matched_keywords.append(kw)
        scores[service_id] = { 'score': score, 'matched': matched_keywords }

    # Sort by score descending
    ranked = sorted(scores.items(), key=lambda x: x[1]['score'], reverse=True)

    if not ranked or ranked[0][1]['score'] == 0:
        return {
            'success': False,
            'message': 'Could not determine service from description',
            'suggestions': list(SERVICE_META.values()),
        }

    top_service_id, top_data = ranked[0]
    return {
        'success': True,
        'recommended': {
            **SERVICE_META[top_service_id],
            'confidence': min(100, top_data['score'] * 10),
            'matchedKeywords': top_data['matched'],
        },
        'alternatives': [
            { **SERVICE_META[sid], 'confidence': min(100, data['score'] * 10) }
            for sid, data in ranked[1:]
            if data['score'] > 0
        ],
    }


# Update: optimization and refinement