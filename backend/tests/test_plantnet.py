"""Тесты клиента Pl@ntNet без сети."""
import io
import urllib.error

from app.services import plantnet

SPECIES = {"results": [{"score": 0.82, "species": {"scientificNameWithoutAuthor": "Solanum lycopersicum",
                                                   "commonNames": ["Томат"]}}]}
DISEASES = {"results": [{"name": "PHYTIN", "score": 0.6, "description": "Phytophthora infestans"}]}


def test_off_without_key(monkeypatch):
    monkeypatch.setenv("PLANTNET_API_KEY", "")
    assert plantnet.identify(b"x")["status"] == "off"


def test_parses_both_answers(monkeypatch):
    monkeypatch.setenv("PLANTNET_API_KEY", "k")
    monkeypatch.setattr(plantnet, "_post", lambda path, jpeg, key: DISEASES if "diseases" in path else SPECIES)
    r = plantnet.identify(b"x")
    assert r["status"] == "ok"
    assert r["species"][0]["common_name"] == "Томат"
    assert r["diseases"][0]["code"] == "PHYTIN"


def test_failure_does_not_raise(monkeypatch):
    monkeypatch.setenv("PLANTNET_API_KEY", "k")

    def boom(*args, **kwargs):
        raise urllib.error.HTTPError("u", 429, "quota", {}, io.BytesIO())

    monkeypatch.setattr(plantnet.urllib.request, "urlopen", boom)
    assert plantnet.identify(b"x")["status"] == "error"


def test_404_means_nothing_found(monkeypatch):
    monkeypatch.setenv("PLANTNET_API_KEY", "k")

    def not_found(*args, **kwargs):
        raise urllib.error.HTTPError("u", 404, "no species", {}, io.BytesIO())

    monkeypatch.setattr(plantnet.urllib.request, "urlopen", not_found)
    r = plantnet.identify(b"x")
    assert r["status"] == "ok" and r["species"] == []


def test_threshold(monkeypatch):
    monkeypatch.setenv("PLANTNET_MIN_SCORE", "0.3")
    assert plantnet.best_confident([{"score": 0.1}]) is None
    assert plantnet.best_confident([{"score": 0.5}]) == {"score": 0.5}
