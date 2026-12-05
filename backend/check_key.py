"""Проверка ключа Gemini из backend/.env. Сам ключ не выводится."""
from dotenv import dotenv_values

env = dotenv_values(".env")
key = (env.get("GEMINI_API_KEY") or "").strip()
model = (env.get("GEMINI_MODEL") or "gemini-3.5-flash-lite").strip()
if not key:
    raise SystemExit("GEMINI_API_KEY is empty in backend/.env")
print(f"Key length: {len(key)}, starts with: {key[:3]}, model: {model}")
try:
    from google import genai

    client = genai.Client(api_key=key)  # keep a reference, otherwise it closes before the request
    client.models.generate_content(model=model, contents="hi")
    print("OK: the key works.")
except Exception as e:
    print("ERROR:", str(e).replace(key, "***")[:600])
