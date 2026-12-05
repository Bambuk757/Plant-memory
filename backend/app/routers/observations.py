import logging
import os
import uuid
from datetime import datetime, timedelta, timezone
from typing import List

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Observation, Plant, SensorReading
from ..schemas import (
    ApiResponse,
    ComparisonRead,
    ObservationRead,
    SensorSummary,
    observation_to_read,
)
from ..services import plantnet
from ..services.gemini import GeminiFailed, GeminiNotConfigured, analyze_image
from ..services.images import InvalidImage, normalize_to_jpeg

router = APIRouter(tags=["observations"])
log = logging.getLogger("uvicorn.error")

UPLOAD_DIR = os.getenv("UPLOAD_DIR", "uploads")
MAX_UPLOAD_BYTES = int(float(os.getenv("MAX_UPLOAD_MB", "10")) * 1024 * 1024)


def _get_plant_or_404(db: Session, plant_id: int) -> Plant:
    plant = db.get(Plant, plant_id)
    if plant is None:
        raise HTTPException(status_code=404, detail=f"Растение {plant_id} не найдено")
    return plant


def _sensor_context(db: Session, plant_id: int):
    """Latest reading from the last hour, as a short text for the AI prompt (or None)."""
    r = (
        db.query(SensorReading)
        .filter(SensorReading.plant_id == plant_id)
        .order_by(SensorReading.recorded_at.desc())
        .first()
    )
    if r is None:
        return None
    recorded = r.recorded_at if r.recorded_at.tzinfo else r.recorded_at.replace(tzinfo=timezone.utc)
    if datetime.now(timezone.utc) - recorded > timedelta(hours=1):
        return None
    parts = []
    if r.temperature is not None:
        parts.append(f"air temperature {r.temperature:.1f} C")
    if r.air_humidity is not None:
        parts.append(f"air humidity {r.air_humidity:.0f}%")
    if r.soil_moisture is not None:
        parts.append(f"soil moisture {r.soil_moisture:.0f}%")
    return ", ".join(parts) or None


@router.post("/api/analyze", response_model=ApiResponse[ObservationRead], status_code=201)
def analyze(image: UploadFile = File(...), plant_id: int = Form(...), db: Session = Depends(get_db)):
    """Upload a photo, analyse it with Pl@ntNet + Gemini and store the result as an observation."""
    _get_plant_or_404(db, plant_id)

    data = image.file.read(MAX_UPLOAD_BYTES + 1)
    if not data:
        raise HTTPException(status_code=400, detail="Файл пустой")
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail=f"Изображение больше {MAX_UPLOAD_BYTES // (1024 * 1024)} МБ")

    try:
        jpeg = normalize_to_jpeg(data)
    except InvalidImage as e:
        raise HTTPException(status_code=400, detail=str(e))

    pn = plantnet.identify(jpeg)  # optional: never raises
    species = plantnet.best_confident(pn["species"])

    try:
        result = analyze_image(jpeg, _sensor_context(db, plant_id),
                               species["scientific_name"] if species else None)
    except GeminiNotConfigured as e:
        raise HTTPException(status_code=503, detail=str(e))
    except GeminiFailed as e:
        log.error("Gemini analysis failed: %s", e)
        raise HTTPException(status_code=502, detail="Не удалось выполнить анализ ИИ. Попробуйте позже.")

    if not result.is_plant:
        raise HTTPException(status_code=422, detail="На фото не найдено растение. Попробуйте другое изображение.")

    # A weak answer is reported as "unclear" instead of looking certain.
    if result.confidence < float(os.getenv("MIN_CONFIDENCE", "0.5")):
        result.health_status = "unclear"

    analysis = result.model_dump()
    analysis["plantnet"] = pn
    # Pl@ntNet always proposes some disease, so hide the guesses for a plant that looks healthy.
    if result.health_status == "healthy":
        analysis["plantnet"] = {**pn, "diseases": []}

    os.makedirs(UPLOAD_DIR, exist_ok=True)
    filename = f"{uuid.uuid4().hex}.jpg"
    with open(os.path.join(UPLOAD_DIR, filename), "wb") as f:
        f.write(jpeg)

    obs = Observation(
        plant_id=plant_id,
        image_path=filename,
        analysis_result=analysis,
        visible_features=result.visible_features,
        possible_concerns=result.possible_concerns,
        confidence=result.confidence,
    )
    db.add(obs)
    db.commit()
    db.refresh(obs)
    return ApiResponse(data=observation_to_read(obs))


@router.get("/api/plants/{plant_id}/observations", response_model=ApiResponse[List[ObservationRead]])
def list_observations(plant_id: int, limit: int = Query(100, ge=1, le=500), db: Session = Depends(get_db)):
    """Newest first."""
    _get_plant_or_404(db, plant_id)
    rows = (
        db.query(Observation)
        .filter(Observation.plant_id == plant_id)
        .order_by(Observation.observed_at.desc(), Observation.id.desc())
        .limit(limit)
        .all()
    )
    return ApiResponse(data=[observation_to_read(o) for o in rows])


@router.get("/api/plants/{plant_id}/compare", response_model=ApiResponse[ComparisonRead])
def compare(plant_id: int, db: Session = Depends(get_db)):
    """Compare the two most recent observations of a plant."""
    _get_plant_or_404(db, plant_id)
    rows = (
        db.query(Observation)
        .filter(Observation.plant_id == plant_id)
        .order_by(Observation.observed_at.desc(), Observation.id.desc())
        .limit(2)
        .all()
    )
    if len(rows) < 2:
        return ApiResponse(data=ComparisonRead(
            plant_id=plant_id,
            latest=observation_to_read(rows[0]) if rows else None,
            message="Для сравнения нужно минимум два наблюдения.",
        ))

    latest, previous = rows
    latest_r, previous_r = observation_to_read(latest), observation_to_read(previous)

    avg = (
        db.query(
            func.count(SensorReading.id),
            func.avg(SensorReading.temperature),
            func.avg(SensorReading.air_humidity),
            func.avg(SensorReading.soil_moisture),
        )
        .filter(
            SensorReading.plant_id == plant_id,
            SensorReading.recorded_at >= previous.observed_at,
            SensorReading.recorded_at <= latest.observed_at,
        )
        .one()
    )
    r1 = lambda v: None if v is None else round(float(v), 1)  # noqa: E731
    summary = SensorSummary(count=avg[0], avg_temperature=r1(avg[1]), avg_air_humidity=r1(avg[2]),
                            avg_soil_moisture=r1(avg[3]))

    days = (latest_r.created_at - previous_r.created_at).total_seconds() / 86400
    changed = None
    if latest_r.health_status and previous_r.health_status:
        changed = latest_r.health_status != previous_r.health_status

    return ApiResponse(data=ComparisonRead(
        plant_id=plant_id,
        latest=latest_r,
        previous=previous_r,
        days_between=round(days, 2),
        status_changed=changed,
        sensors_between=summary,
    ))
