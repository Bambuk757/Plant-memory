from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from ..database import get_db
from ..schemas import ApiResponse, HealthData

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health", response_model=ApiResponse[HealthData])
def health(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))  # fails (-> 500) if the database is unreachable
    return ApiResponse(data=HealthData(status="ok", database="ok"))
