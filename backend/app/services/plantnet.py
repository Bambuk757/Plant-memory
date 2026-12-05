"""Pl@ntNet: определение вида и возможных болезней. Только стандартная библиотека.

Pl@ntNet дополняет Gemini и не обязателен: без PLANTNET_API_KEY или при сбое анализ всё равно выполняется.
Документация: https://my.plantnet.org/doc/api/identify и https://my.plantnet.org/doc/api/diseases
"""
import json
import logging
import os
import urllib.error
import urllib.parse
import urllib.request
import uuid

log = logging.getLogger("uvicorn.error")

BASE_URL = "https://my-api.plantnet.org/v2"
TIMEOUT = 20  # секунд на один запрос


def min_score() -> float:
    """Результат ниже этой оценки считается неуверенным."""
    return float(os.getenv("PLANTNET_MIN_SCORE", "0.3"))


def _multipart(jpeg: bytes):
    boundary = uuid.uuid4().hex
    body = b"".join([
        f"--{boundary}\r\n".encode(),
        b'Content-Disposition: form-data; name="images"; filename="plant.jpg"\r\n',
        b"Content-Type: image/jpeg\r\n\r\n",
        jpeg,
        f"\r\n--{boundary}\r\n".encode(),
        b'Content-Disposition: form-data; name="organs"\r\n\r\nauto',
        f"\r\n--{boundary}--\r\n".encode(),
    ])
    return body, f"multipart/form-data; boundary={boundary}"


def _post(path: str, jpeg: bytes, key: str) -> dict:
    """Возвращает JSON ответа. 404 (растение не распознано) - это пустой результат, а не сбой."""
    query = urllib.parse.urlencode({"api-key": key, "nb-results": 3, "lang": os.getenv("PLANTNET_LANG", "ru")})
    body, content_type = _multipart(jpeg)
    req = urllib.request.Request(f"{BASE_URL}{path}?{query}", data=body, headers={"Content-Type": content_type})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
            return json.load(resp)
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return {"results": []}
        raise


def parse_species(payload: dict) -> list:
    out = []
    for item in payload.get("results") or []:
        species = item.get("species") or {}
        name = species.get("scientificNameWithoutAuthor") or species.get("scientificName")
        if not name:
            continue
        common = species.get("commonNames") or []
        out.append({"scientific_name": name, "common_name": common[0] if common else None,
                    "score": float(item.get("score") or 0)})
    return out[:3]


def parse_diseases(payload: dict) -> list:
    out = []
    for item in payload.get("results") or []:
        code = item.get("name")  # код EPPO
        name = item.get("description") or code
        if name:
            out.append({"code": code, "name": name, "score": float(item.get("score") or 0)})
    return out[:3]


def identify(jpeg: bytes) -> dict:
    """Никогда не бросает исключений. status: ok | partial | error | off."""
    key = os.getenv("PLANTNET_API_KEY", "").strip()
    if not key:
        return {"status": "off", "species": [], "diseases": []}
    result, failed = {}, 0
    for field, path, parse in (("species", "/identify/all", parse_species),
                               ("diseases", "/diseases/identify", parse_diseases)):
        try:
            result[field] = parse(_post(path, jpeg, key))
        except Exception as e:  # сеть, квота (429), неверный ключ, странный ответ
            # URL содержит ключ, поэтому в лог пишем только тип ошибки и код.
            log.warning("Pl@ntNet %s failed: %s %s", field, type(e).__name__, getattr(e, "code", ""))
            result[field] = []
            failed += 1
    result["status"] = ("ok", "partial", "error")[failed]
    return result


def best_confident(items: list):
    """Лучший вариант, если его оценка не ниже порога, иначе None."""
    if items and items[0]["score"] >= min_score():
        return items[0]
    return None
