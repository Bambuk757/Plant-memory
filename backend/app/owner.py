"""Кому принадлежит растение. Без регистрации: каждый браузер присылает свой случайный X-User-Id."""
import re

from fastapi import Header, HTTPException
from sqlalchemy.orm import Session

from .models import Plant


def get_owner(x_user_id: str = Header(default="")) -> str:
    if not re.fullmatch(r"[A-Za-z0-9-]{16,64}", x_user_id):
        raise HTTPException(status_code=400, detail="Не передан идентификатор пользователя. Обновите страницу.")
    return x_user_id


def get_own_plant(db: Session, plant_id: int, owner: str) -> Plant:
    """Чужое растение выглядит так же, как несуществующее."""
    plant = db.get(Plant, plant_id)
    if plant is None or plant.owner_id != owner:
        raise HTTPException(status_code=404, detail=f"Растение {plant_id} не найдено")
    return plant
