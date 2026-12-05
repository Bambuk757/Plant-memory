import os
from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Plant
from ..owner import get_own_plant, get_owner
from ..schemas import ApiResponse, PlantCreate, PlantRead

router = APIRouter(prefix="/api/plants", tags=["plants"])
UPLOAD_DIR = os.getenv("UPLOAD_DIR", "uploads")


@router.get("", response_model=ApiResponse[List[PlantRead]])
def list_plants(db: Session = Depends(get_db), owner: str = Depends(get_owner)):
    plants = db.query(Plant).filter(Plant.owner_id == owner).order_by(Plant.id).all()
    return ApiResponse(data=plants)


@router.post("", response_model=ApiResponse[PlantRead], status_code=201)
def create_plant(payload: PlantCreate, db: Session = Depends(get_db), owner: str = Depends(get_owner)):
    plant = Plant(**payload.model_dump(), owner_id=owner)
    db.add(plant)
    db.commit()
    db.refresh(plant)
    return ApiResponse(data=plant)


@router.get("/{plant_id}", response_model=ApiResponse[PlantRead])
def get_plant(plant_id: int, db: Session = Depends(get_db), owner: str = Depends(get_owner)):
    return ApiResponse(data=get_own_plant(db, plant_id, owner))


@router.delete("/{plant_id}/species", response_model=ApiResponse[PlantRead])
def delete_species(plant_id: int, db: Session = Depends(get_db), owner: str = Depends(get_owner)):
    """Убирает тип (культуру) растения."""
    plant = get_own_plant(db, plant_id, owner)
    plant.species = None
    db.commit()
    db.refresh(plant)
    return ApiResponse(data=plant)


@router.delete("/{plant_id}", response_model=ApiResponse[int])
def delete_plant(plant_id: int, db: Session = Depends(get_db), owner: str = Depends(get_owner)):
    """Удаляет профиль растения вместе с наблюдениями, показаниями датчиков и фото."""
    plant = get_own_plant(db, plant_id, owner)
    files = [o.image_path for o in plant.observations if o.image_path]
    db.delete(plant)
    db.commit()
    for name in files:
        try:
            os.remove(os.path.join(UPLOAD_DIR, name))
        except OSError:
            pass  # файла уже нет
    return ApiResponse(data=plant_id)
