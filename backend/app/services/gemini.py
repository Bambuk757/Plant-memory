"""Plant photo analysis with Google Gemini. The API key is read from GEMINI_API_KEY (backend only)."""
import os
from typing import List, Literal, Optional

from pydantic import BaseModel


# Язык ответа ИИ по коду языка сайта. Неизвестный код или его отсутствие -> ANALYSIS_LANGUAGE (по умолчанию русский).
LANGUAGES = {
    "ru": "Russian",
    "ky": "Kyrgyz (кыргыз тили, Cyrillic script, simple and natural wording)",
}


def language_name(code: Optional[str] = None) -> str:
    return LANGUAGES.get((code or "").lower()) or os.getenv("ANALYSIS_LANGUAGE", "Russian")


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
- Write the free-text fields (plant_type, visible_features, possible_concerns, recommendation, summary)
  in {language}. Keep the fixed values of the other fields exactly as specified.
{context}"""


def _client_and_model():
    key = os.getenv("GEMINI_API_KEY", "").strip()
    if not key:
        raise GeminiNotConfigured("На сервере не задан GEMINI_API_KEY")
    from google import genai  # imported lazily so the API starts without the SDK configured

    return genai.Client(api_key=key), os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")


def analyze_image(jpeg: bytes, sensor_context: Optional[str] = None,
                  species_hint: Optional[str] = None, language: Optional[str] = None) -> PlantAnalysis:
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
    prompt = PROMPT.format(language=language_name(language), context=context)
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


# ---------------------------------------------------------------------------
# Plant Memory: comparison of two photos of the SAME plant taken at different times
# ---------------------------------------------------------------------------

class ChangeAnalysis(BaseModel):
    """Structured result of comparing an earlier and a later photo."""
    comparable: bool                                              # False if the photos cannot be matched
    change_level: Literal["none", "minor", "notable", "unclear"]
    changes: List[str]                                            # visible differences only
    possible_concerns: List[str]                                  # possible explanations, NOT diagnoses
    confidence: float                                             # 0.0 - 1.0
    summary: str
    recommendation: str
    retake_advice: Optional[str] = None                           # how to take a better photo, if needed


COMPARE_PROMPT = """You are assisting a plant-monitoring app. You get two photos of the same plant:
photo 1 was taken EARLIER, photo 2 was taken LATER. Compare them and fill in the JSON.

Rules:
- Describe only differences that are actually visible. Do not invent details.
- Ignore differences caused by lighting, white balance, camera angle, zoom or background.
  Do not treat them as changes in the plant.
- If the photos do not show the same plant, or the angle, distance or light is too different to compare
  fairly, or a photo is blurry or dark, set comparable to false, change_level to "unclear", give a low
  confidence and explain in retake_advice how to take a standardized photo (same place, angle, distance, light).
- change_level: "none" (no visible change), "minor" (small visible change worth watching),
  "notable" (clear visible change, a manual inspection is recommended), "unclear" (cannot tell).
- changes: short list of visible differences (leaf colour, spots, texture, drooping, damage, new growth).
  Empty list if nothing changed.
- possible_concerns are POSSIBLE explanations, not diagnoses. Never state a disease as a fact.
- confidence is a number from 0.0 to 1.0 for how sure you are of change_level.
- summary: one or two plain sentences. recommendation: one short, practical suggestion.
- Write the free-text fields (changes, possible_concerns, summary, recommendation, retake_advice)
  in {language}. Keep the fixed values of the other fields exactly as specified.
{context}"""


def compare_images(before_jpeg: bytes, after_jpeg: bytes, sensor_context: Optional[str] = None,
                   language: Optional[str] = None) -> ChangeAnalysis:
    from google.genai import types

    client, model = _client_and_model()
    context = (
        f"\nAverage sensor readings between the two photos (context only, do not claim they caused any change): "
        f"{sensor_context}\n"
        if sensor_context
        else ""
    )
    prompt = COMPARE_PROMPT.format(language=language_name(language), context=context)
    try:
        resp = client.models.generate_content(
            model=model,
            contents=[
                "Photo 1 (earlier):",
                types.Part.from_bytes(data=before_jpeg, mime_type="image/jpeg"),
                "Photo 2 (later):",
                types.Part.from_bytes(data=after_jpeg, mime_type="image/jpeg"),
                prompt,
            ],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=ChangeAnalysis,
                temperature=0.2,
            ),
        )
        result = resp.parsed if isinstance(resp.parsed, ChangeAnalysis) else ChangeAnalysis.model_validate_json(resp.text)
    except GeminiNotConfigured:
        raise
    except Exception as e:  # network, quota, safety block, bad JSON ...
        raise GeminiFailed(f"{type(e).__name__}: {e}") from e

    result.confidence = max(0.0, min(1.0, float(result.confidence)))
    return result
