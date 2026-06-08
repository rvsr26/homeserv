from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List
import uvicorn
import os

from models.sentiment import analyze_sentiment
from models.nlp_diagnosis import diagnose_problem
from models.recommender import recommend_providers
from models.demand_forecast import forecast_demand
from models.dynamic_pricing import get_dynamic_price
from models.fraud_detection import check_fraud
from models.maintenance import predict_next_service

app = FastAPI(
    title="homeserv ML Service",
    description="Machine Learning microservice for the homeserv platform",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Health ───────────────────────────────────────────────
@app.get("/health")
def health():
    return {"status": "ok", "service": "homeserv-ml"}

# ─── Sentiment Analysis ───────────────────────────────────
class SentimentRequest(BaseModel):
    text: str

@app.post("/sentiment")
def sentiment(req: SentimentRequest):
    result = analyze_sentiment(req.text)
    return result

# ─── NLP Problem Diagnosis ────────────────────────────────
class DiagnoseRequest(BaseModel):
    text: str

@app.post("/diagnose")
def diagnose(req: DiagnoseRequest):
    result = diagnose_problem(req.text)
    return result

# ─── Provider Recommendations ────────────────────────────
@app.get("/recommend")
def recommend(
    userId: str,
    serviceId: str,
    lng: float,
    lat: float,
    limit: int = 5
):
    result = recommend_providers(userId, serviceId, lng, lat, limit)
    return result

# ─── Demand Forecast ──────────────────────────────────────
@app.get("/demand")
def demand(serviceId: str, days: int = 7):
    result = forecast_demand(serviceId, days)
    return result

# ─── Dynamic Pricing ──────────────────────────────────────
@app.get("/pricing")
def pricing(serviceId: str, lng: Optional[float] = None, lat: Optional[float] = None):
    result = get_dynamic_price(serviceId)
    return result

# ─── Fraud Detection ──────────────────────────────────────
class FraudRequest(BaseModel):
    userId: str
    bookingCount: int = 0
    reviewCount: int = 0
    cancelRate: float = 0.0
    avgSpend: float = 0.0

@app.post("/fraud-check")
def fraud_check(req: FraudRequest):
    result = check_fraud(req.dict())
    return result

# ─── Predictive Maintenance ───────────────────────────────
class MaintenanceRequest(BaseModel):
    serviceSlug: str
    lastServiceDate: str

@app.post("/predict-maintenance")
def maintenance_predict(req: MaintenanceRequest):
    result = predict_next_service(req.serviceSlug, req.lastServiceDate)
    return result

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)

