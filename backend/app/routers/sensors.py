import os
import secrets
from typing import List

from fastapi import APIRouter, Depends, Header, HTTPException, Query
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Plant, SensorReading
from ..owner import get_own_plant, get_owner
from ..schemas import ApiResponse, SensorCreate, SensorReadingRead, sensor_to_read

router = APIRouter(tags=["sensors"])


def require_device_key(x_api_key: str = Header(default="")):
    """If SENSOR_API_KEY is set on the server, the ESP32 must send the same value in X-API-Key."""
    expected = os.getenv("SENSOR_API_KEY", "")
    if expected and not secrets.compare_digest(x_api_key, expected):
        raise HTTPException(status_code=401, detail="Неверный или отсутствующий заголовок X-API-Key")


@router.post("/api/sensors", response_model=ApiResponse[SensorReadingRead], status_code=201,
             dependencies=[Depends(require_device_key)])
def create_reading(payload: SensorCreate, db: Session = Depends(get_db)):
    if db.get(Plant, payload.plant_id) is None:
        raise HTTPException(status_code=404, detail=f"Растение {payload.plant_id} не найдено")
    reading = SensorReading(**payload.model_dump())
    db.add(reading)
    db.commit()
    db.refresh(reading)
    return ApiResponse(data=sensor_to_read(reading))


@router.get("/api/plants/{plant_id}/sensors", response_model=ApiResponse[List[SensorReadingRead]])
def list_readings(plant_id: int, limit: int = Query(200, ge=1, le=1000), db: Session = Depends(get_db),
                  owner: str = Depends(get_owner)):
    """The latest `limit` readings, oldest first (ready for charts)."""
    get_own_plant(db, plant_id, owner)
    rows = (
        db.query(SensorReading)
        .filter(SensorReading.plant_id == plant_id)
        .order_by(SensorReading.recorded_at.desc(), SensorReading.id.desc())
        .limit(limit)
        .all()
    )
    return ApiResponse(data=[sensor_to_read(r) for r in reversed(rows)])
