import math
import random
from datetime import datetime

def recommend_providers(user_id: str, service_id: str, lng: float, lat: float, limit: int = 5) -> dict:
    """
    Recommend service providers based on a composite score.
    In production: fetch real worker data from MongoDB and apply
    collaborative filtering + distance weighting.
    
    Score = 0.35 * rating_norm + 0.25 * completion_rate + 0.20 * response_rate + 0.20 * distance_score
    """
    # Simulated worker pool (replace with MongoDB query in production)
    mock_workers = [
        { 'id': 'w1', 'name': 'Amit Kumar', 'rating': 4.9, 'completedJobs': 234, 'cancelRate': 0.02, 'responseRate': 0.98, 'distanceKm': 1.2 },
        { 'id': 'w2', 'name': 'Rajesh Sharma', 'rating': 4.7, 'completedJobs': 187, 'cancelRate': 0.05, 'responseRate': 0.94, 'distanceKm': 2.5 },
        { 'id': 'w3', 'name': 'Suresh Patel', 'rating': 4.5, 'completedJobs': 89, 'cancelRate': 0.08, 'responseRate': 0.90, 'distanceKm': 3.7 },
        { 'id': 'w4', 'name': 'Deepak Verma', 'rating': 4.8, 'completedJobs': 312, 'cancelRate': 0.03, 'responseRate': 0.97, 'distanceKm': 0.8 },
        { 'id': 'w5', 'name': 'Manish Gupta', 'rating': 4.6, 'completedJobs': 145, 'cancelRate': 0.06, 'responseRate': 0.92, 'distanceKm': 4.1 },
    ]

    scored = []
    for w in mock_workers:
        rating_norm = w['rating'] / 5.0
        total = w['completedJobs'] / (w['completedJobs'] + 1)
        completion_rate = 1 - w['cancelRate']
        response_rate = w['responseRate']
        # Distance score: closer is better (inverse, capped at 10km)
        distance_score = max(0, 1 - (w['distanceKm'] / 10.0))

        score = (
            0.35 * rating_norm +
            0.25 * completion_rate +
            0.20 * response_rate +
            0.20 * distance_score
        )

        scored.append({
            **w,
            'score': round(score, 4),
            'estimatedArrivalMinutes': int(w['distanceKm'] * 5),  # 5 min/km estimate
        })

    ranked = sorted(scored, key=lambda x: x['score'], reverse=True)
    return { 'providers': ranked[:limit], 'total': len(ranked) }


# Update: optimization and refinement