import logging
import os
import uuid
from datetime import datetime, timedelta, timezone
from typing import List, Literal, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Observation, SensorReading
from ..owner import get_own_plant, get_owner
from ..schemas import (
    ApiResponse,
    ChangeAnalysisRead,
    ComparisonRead,
    ObservationRead,
    SensorSummary,
    observation_to_read,
)
from ..services import plantnet
from ..services.gemini import GeminiFailed, GeminiNotConfigured, analyze_image, compare_images
from ..services.images import InvalidImage, normalize_to_jpeg

router = APIRouter(tags=["observations"])
log = logging.getLogger("uvicorn.error")

UPLOAD_DIR = os.getenv("UPLOAD_DIR", "uploads")
MAX_UPLOAD_BYTES = int(float(os.getenv("MAX_UPLOAD_MB", "10")) * 1024 * 1024)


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
def analyze(image: UploadFile = File(...), plant_id: int = Form(...), lang: Optional[str] = Form(None),
            db: Session = Depends(get_db), owner: str = Depends(get_owner)):
    """Upload a photo, analyse it with Pl@ntNet + Gemini and store the result as an observation."""
    get_own_plant(db, plant_id, owner)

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
                               species["scientific_name"] if species else None, language=lang)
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
def list_observations(plant_id: int, limit: int = Query(100, ge=1, le=500), db: Session = Depends(get_db),
                      owner: str = Depends(get_owner)):
    """Newest first."""
    get_own_plant(db, plant_id, owner)
    rows = (
        db.query(Observation)
        .filter(Observation.plant_id == plant_id)
        .order_by(Observation.observed_at.desc(), Observation.id.desc())
        .limit(limit)
        .all()
    )
    return ApiResponse(data=[observation_to_read(o) for o in rows])


STATUS_BY_LEVEL = {"none": "normal", "minor": "monitor", "notable": "needs_inspection", "unclear": "unclear"}


def _pick_pair(db: Session, plant_id: int, against: str):
    """Returns (latest, other) observations, or None if there are fewer than two.
    other = the previous observation, or the very first one (the baseline) when against == "first"."""
    order = (Observation.observed_at.desc(), Observation.id.desc())
    latest = db.query(Observation).filter(Observation.plant_id == plant_id).order_by(*order).first()
    if latest is None:
        return None
    if against == "first":
        other = (
            db.query(Observation)
            .filter(Observation.plant_id == plant_id)
            .order_by(Observation.observed_at.asc(), Observation.id.asc())
            .first()
        )
    else:
        other = (
            db.query(Observation)
            .filter(Observation.plant_id == plant_id, Observation.id != latest.id)
            .order_by(*order)
            .first()
        )
    if other is None or other.id == latest.id:
        return None
    return latest, other


def _sensor_summary(db: Session, plant_id: int, older: Observation, newer: Observation) -> SensorSummary:
    avg = (
        db.query(
            func.count(SensorReading.id),
            func.avg(SensorReading.temperature),
            func.avg(SensorReading.air_humidity),
            func.avg(SensorReading.soil_moisture),
        )
        .filter(
            SensorReading.plant_id == plant_id,
            SensorReading.recorded_at >= older.observed_at,
            SensorReading.recorded_at <= newer.observed_at,
        )
        .one()
    )
    r1 = lambda v: None if v is None else round(float(v), 1)  # noqa: E731
    return SensorSummary(count=avg[0], avg_temperature=r1(avg[1]), avg_air_humidity=r1(avg[2]),
                         avg_soil_moisture=r1(avg[3]))


def _sensor_text(s: SensorSummary):
    parts = []
    if s.avg_temperature is not None:
        parts.append(f"air temperature {s.avg_temperature} C")
    if s.avg_air_humidity is not None:
        parts.append(f"air humidity {s.avg_air_humidity}%")
    if s.avg_soil_moisture is not None:
        parts.append(f"soil moisture {s.avg_soil_moisture}%")
    return ", ".join(parts) or None


def _build_comparison(db: Session, plant_id: int, against: str) -> ComparisonRead:
    pair = _pick_pair(db, plant_id, against)
    if pair is None:
        latest = (
            db.query(Observation)
            .filter(Observation.plant_id == plant_id)
            .order_by(Observation.observed_at.desc(), Observation.id.desc())
            .first()
        )
        return ComparisonRead(
            plant_id=plant_id,
            against=against,
            latest=observation_to_read(latest) if latest else None,
            message="Для сравнения нужно минимум два наблюдения.",
        )

    latest, other = pair
    latest_r, other_r = observation_to_read(latest), observation_to_read(other)
    days = (latest_r.created_at - other_r.created_at).total_seconds() / 86400
    changed = None
    if latest_r.health_status and other_r.health_status:
        changed = latest_r.health_status != other_r.health_status

    # A comparison made earlier by POST is stored on the latest observation and reused until a newer photo appears.
    cached = ((latest.analysis_result or {}).get("comparison") or {}).get(against)
    ai = ChangeAnalysisRead.model_validate(cached) if cached and cached.get("other_id") == other.id else None

    return ComparisonRead(
        plant_id=plant_id,
        against=against,
        latest=latest_r,
        previous=other_r,
        days_between=round(days, 2),
        status_changed=changed,
        sensors_between=_sensor_summary(db, plant_id, other, latest),
        ai=ai,
    )


@router.get("/api/plants/{plant_id}/compare", response_model=ApiResponse[ComparisonRead])
def compare(plant_id: int, against: Literal["previous", "first"] = Query("previous"),
            owner: str = Depends(get_owner),
            db: Session = Depends(get_db)):
    """Two photos of a plant side by side: the latest and the previous (or the very first) one.
    `ai` is filled only if the AI comparison was already run (POST on the same path)."""
    get_own_plant(db, plant_id, owner)
    return ApiResponse(data=_build_comparison(db, plant_id, against))


def _read_photo(obs: Observation) -> bytes:
    path = os.path.join(UPLOAD_DIR, obs.image_path or "")
    try:
        with open(path, "rb") as f:
            return f.read()
    except OSError:
        raise HTTPException(status_code=404, detail="Файл фотографии не найден на сервере")


@router.post("/api/plants/{plant_id}/compare", response_model=ApiResponse[ComparisonRead])
def compare_with_ai(plant_id: int, against: Literal["previous", "first"] = Query("previous"),
                    lang: Optional[str] = Query(None),
                    owner: str = Depends(get_owner),
                    db: Session = Depends(get_db)):
    """Asks the AI what visibly changed between two photos of the plant and stores the answer."""
    get_own_plant(db, plant_id, owner)
    pair = _pick_pair(db, plant_id, against)
    if pair is None:
        raise HTTPException(status_code=409, detail="Для сравнения нужно минимум два наблюдения")
    latest, other = pair

    try:
        result = compare_images(_read_photo(other), _read_photo(latest),
                                _sensor_text(_sensor_summary(db, plant_id, other, latest)), language=lang)
    except GeminiNotConfigured as e:
        raise HTTPException(status_code=503, detail=str(e))
    except GeminiFailed as e:
        log.error("Gemini comparison failed: %s", e)
        raise HTTPException(status_code=502, detail="Не удалось выполнить сравнение ИИ. Попробуйте позже.")

    # A weak or impossible comparison is reported as "unclear" instead of looking certain.
    if not result.comparable or result.confidence < float(os.getenv("MIN_CONFIDENCE", "0.5")):
        result.change_level = "unclear"

    stored = {**result.model_dump(), "status": STATUS_BY_LEVEL[result.change_level],
              "is_diagnosis": False, "other_id": other.id}
    analysis = dict(latest.analysis_result or {})
    comparisons = dict(analysis.get("comparison") or {})
    comparisons[against] = stored
    analysis["comparison"] = comparisons
    latest.analysis_result = analysis  # a new dict, so SQLAlchemy notices the JSON change
    db.commit()

    return ApiResponse(data=_build_comparison(db, plant_id, against))
