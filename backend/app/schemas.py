from datetime import datetime, timezone
from typing import Annotated, Any, Generic, List, Optional, TypeVar

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, field_validator, model_validator

from .models import Observation, SensorReading
from .services.plantnet import min_score

T = TypeVar("T")


def _as_utc(v: datetime) -> datetime:
    """SQLite drops the timezone, so naive values coming from the DB are UTC.
    Marking them as UTC makes the JSON end with 'Z' and the browser parses it correctly."""
    if v.tzinfo is None:
        return v.replace(tzinfo=timezone.utc)
    return v.astimezone(timezone.utc)


UTCDateTime = Annotated[datetime, AfterValidator(_as_utc)]


class ApiResponse(BaseModel, Generic[T]):
    """Every successful response uses this envelope."""
    success: bool = True
    data: T


class ErrorBody(BaseModel):
    code: str
    message: str
    details: Optional[Any] = None


class ErrorResponse(BaseModel):
    """Every error response uses this envelope."""
    success: bool = False
    error: ErrorBody


# ---------- plants ----------

class PlantCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    species: Optional[str] = Field(default=None, max_length=100)
    location: Optional[str] = Field(default=None, max_length=100)

    @field_validator("name")
    @classmethod
    def name_not_blank(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("название не может быть пустым")
        return v


class PlantRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    species: Optional[str] = None
    location: Optional[str] = None
    created_at: UTCDateTime


class HealthData(BaseModel):
    status: str
    database: str


# ---------- sensors ----------

class SensorCreate(BaseModel):
    """Body sent by the ESP32. A value that could not be read is null, never invented."""
    plant_id: int
    temperature: Optional[float] = Field(default=None, ge=-40, le=80)      # deg C
    air_humidity: Optional[float] = Field(default=None, ge=0, le=100)      # %
    soil_moisture: Optional[float] = Field(default=None, ge=0, le=100)     # %

    @model_validator(mode="after")
    def at_least_one_value(self):
        if self.temperature is None and self.air_humidity is None and self.soil_moisture is None:
            raise ValueError("нужно передать хотя бы одно из значений: temperature, air_humidity, soil_moisture")
        return self


class SensorReadingRead(BaseModel):
    id: int
    plant_id: int
    created_at: UTCDateTime
    temperature: Optional[float] = None
    air_humidity: Optional[float] = None
    soil_moisture: Optional[float] = None


def sensor_to_read(r: SensorReading) -> SensorReadingRead:
    return SensorReadingRead(
        id=r.id,
        plant_id=r.plant_id,
        created_at=r.recorded_at,
        temperature=r.temperature,
        air_humidity=r.air_humidity,
        soil_moisture=r.soil_moisture,
    )


# ---------- observations ----------

class SpeciesGuess(BaseModel):
    scientific_name: str
    common_name: Optional[str] = None
    score: float


class DiseaseGuess(BaseModel):
    code: Optional[str] = None      # EPPO code
    name: str
    score: float


class ObservationRead(BaseModel):
    id: int
    plant_id: int
    created_at: UTCDateTime
    image_url: Optional[str] = None
    health_status: Optional[str] = None      # healthy | attention | critical | unclear
    summary: Optional[str] = None
    recommendation: Optional[str] = None
    plant_type: Optional[str] = None
    image_quality: Optional[str] = None      # good | fair | poor
    visible_features: List[str] = []
    possible_concerns: List[str] = []        # possible explanations, NOT diagnoses
    confidence: Optional[float] = None       # 0.0 - 1.0
    plantnet_status: Optional[str] = None    # ok | partial | error | off
    species_guesses: List[SpeciesGuess] = []
    disease_guesses: List[DiseaseGuess] = []  # only those above PLANTNET_MIN_SCORE


def observation_to_read(o: Observation) -> ObservationRead:
    result = o.analysis_result or {}
    pn = result.get("plantnet") or {}
    return ObservationRead(
        id=o.id,
        plant_id=o.plant_id,
        created_at=o.observed_at,
        image_url=f"/uploads/{o.image_path}" if o.image_path else None,
        health_status=result.get("health_status"),
        summary=result.get("summary"),
        recommendation=result.get("recommendation"),
        plant_type=result.get("plant_type"),
        image_quality=result.get("image_quality"),
        visible_features=o.visible_features or [],
        possible_concerns=o.possible_concerns or [],
        confidence=o.confidence,
        plantnet_status=pn.get("status"),
        species_guesses=pn.get("species") or [],
        disease_guesses=[d for d in pn.get("diseases") or [] if d["score"] >= min_score()],
    )


class SensorSummary(BaseModel):
    count: int
    avg_temperature: Optional[float] = None
    avg_air_humidity: Optional[float] = None
    avg_soil_moisture: Optional[float] = None


class ChangeAnalysisRead(BaseModel):
    """AI comparison of two photos. It is a monitoring indicator, not a diagnosis."""
    comparable: bool
    change_level: str                        # none | minor | notable | unclear
    status: str                              # normal | monitor | needs_inspection | unclear
    changes: List[str] = []
    possible_concerns: List[str] = []        # possible explanations, NOT diagnoses
    confidence: Optional[float] = None       # 0.0 - 1.0
    summary: Optional[str] = None
    recommendation: Optional[str] = None
    retake_advice: Optional[str] = None
    is_diagnosis: bool = False


class ComparisonRead(BaseModel):
    plant_id: int
    against: str = "previous"                 # previous | first: which photo `previous` is
    latest: Optional[ObservationRead] = None
    previous: Optional[ObservationRead] = None
    days_between: Optional[float] = None
    status_changed: Optional[bool] = None
    sensors_between: Optional[SensorSummary] = None   # averages between the two observations
    ai: Optional[ChangeAnalysisRead] = None           # filled after POST /api/plants/{id}/compare
    message: Optional[str] = None
