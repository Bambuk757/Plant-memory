from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Plant
from ..schemas import ApiResponse, PlantCreate, PlantRead

router = APIRouter(prefix="/api/plants", tags=["plants"])


@router.get("", response_model=ApiResponse[List[PlantRead]])
def list_plants(db: Session = Depends(get_db)):
    plants = db.query(Plant).order_by(Plant.id).all()
    return ApiResponse(data=plants)


@router.post("", response_model=ApiResponse[PlantRead], status_code=201)
def create_plant(payload: PlantCreate, db: Session = Depends(get_db)):
    plant = Plant(**payload.model_dump())
    db.add(plant)
    db.commit()
    db.refresh(plant)
    return ApiResponse(data=plant)


@router.get("/{plant_id}", response_model=ApiResponse[PlantRead])
def get_plant(plant_id: int, db: Session = Depends(get_db)):
    plant = db.get(Plant, plant_id)
    if plant is None:
        raise HTTPException(status_code=404, detail=f"Растение {plant_id} не найдено")
    return ApiResponse(data=plant)
