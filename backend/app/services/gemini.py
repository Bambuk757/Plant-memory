"""Plant photo analysis with Google Gemini. The API key is read from GEMINI_API_KEY (backend only)."""
import os
from typing import List, Literal, Optional

from pydantic import BaseModel


class GeminiNotConfigured(RuntimeError):
    pass


class GeminiFailed(RuntimeError):
    pass


class PlantAnalysis(BaseModel):
    """Structured result requested from Gemini."""
    is_plant: bool
    plant_type: Optional[str] = None
    image_quality: Literal["good", "fair", "poor"]
    health_status: Literal["healthy", "attention", "critical", "unclear"]
    visible_features: List[str]
    possible_concerns: List[str]
    recommendation: str
    summary: str
    confidence: float


PROMPT = """You are assisting a home plant-monitoring app. Look at the photo and fill in the JSON.

Rules:
- Describe only what is actually visible. Do not invent details.
- possible_concerns are POSSIBLE explanations, not diagnoses. Never state a disease as a fact.
- If the photo is blurry, dark, too far away, or the plant is not clearly visible, set image_quality to "poor",
  health_status to "unclear" and give a low confidence.
- If the photo does not contain a plant, set is_plant to false and health_status to "unclear".
- health_status: "healthy" (no visible problems), "attention" (minor visible signs worth watching),
  "critical" (severe visible damage), "unclear" (cannot tell).
- confidence is a number from 0.0 to 1.0 for how sure you are of health_status.
- summary: one or two plain sentences. recommendation: one short, practical suggestion.
- Write all text fields in {language}.
{context}"""


def _client_and_model():
    key = os.getenv("GEMINI_API_KEY", "").strip()
    if not key:
        raise GeminiNotConfigured("На сервере не задан GEMINI_API_KEY")
    from google import genai  # imported lazily so the API starts without the SDK configured

    return genai.Client(api_key=key), os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")


def analyze_image(jpeg: bytes, sensor_context: Optional[str] = None,
                  species_hint: Optional[str] = None) -> PlantAnalysis:
    from google.genai import types

    client, model = _client_and_model()
    context = (
        f"\nRecent sensor reading (context only, may be unrelated to the photo): {sensor_context}\n"
        if sensor_context
        else ""
    )
    if species_hint:
        context += (f"\nA separate classifier suggests the species is: {species_hint}. "
                    "It may be wrong; rely on the photo.\n")
    prompt = PROMPT.format(language=os.getenv("ANALYSIS_LANGUAGE", "Russian"), context=context)
    try:
        resp = client.models.generate_content(
            model=model,
            contents=[types.Part.from_bytes(data=jpeg, mime_type="image/jpeg"), prompt],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=PlantAnalysis,
                temperature=0.2,
            ),
        )
        result = resp.parsed if isinstance(resp.parsed, PlantAnalysis) else PlantAnalysis.model_validate_json(resp.text)
    except GeminiNotConfigured:
        raise
    except Exception as e:  # network, quota, safety block, bad JSON ...
        raise GeminiFailed(f"{type(e).__name__}: {e}") from e

    result.confidence = max(0.0, min(1.0, float(result.confidence)))
    return result
