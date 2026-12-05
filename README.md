# Plant Memory

Мониторинг растений: ESP32 присылает температуру, влажность воздуха и влажность почвы; фотографии растений
анализируют Pl@ntNet и ИИ (Gemini); веб-панель показывает, как у каждого растения идут дела со временем.

```
esp32/      Прошивка для Arduino (DHT22 + ёмкостный датчик почвы -> POST /api/sensors)
backend/    FastAPI + SQLAlchemy (по умолчанию SQLite)
frontend/   React + Vite + TypeScript + Tailwind
ml/         Ноутбук Colab для обучения своей модели
```

## Быстрый старт

### 1. Бэкенд
```bash
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env        # впишите GEMINI_API_KEY и (по желанию) SENSOR_API_KEY
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
Документация API: http://localhost:8000/docs. Параметр `--host 0.0.0.0` нужен, чтобы ESP32 мог достучаться до сервера.

Тесты: `pip install -r requirements-dev.txt && pytest`

### 2. Фронтенд
```bash
cd frontend
npm install
cp .env.example .env
npm run dev                 # http://localhost:5173
```

### 3. ESP32
1. Откройте `esp32/plant_memory_esp32/plant_memory_esp32.ino` в Arduino IDE (библиотеки перечислены в начале файла).
2. Скопируйте `secrets.h.example` в `secrets.h` и впишите Wi-Fi, адрес сервера (IP вашего компьютера в локальной сети)
   и `API_KEY` (то же значение, что `SENSOR_API_KEY` в `backend/.env`).
3. Создайте растение (команда ниже), впишите его id в `PLANT_ID` в скетче, откалибруйте `SOIL_DRY_RAW` и
   `SOIL_WET_RAW` под свой датчик и загрузите прошивку.

```bash
curl -X POST http://localhost:8000/api/plants -H "Content-Type: application/json" -d '{"name":"Фикус"}'
```

## Pl@ntNet

Получите ключ на https://my.plantnet.org и впишите `PLANTNET_API_KEY` в `backend/.env`. Без ключа работает только Gemini.
Один анализ делает два запроса (вид и болезни), то есть бесплатных 500 в день хватает примерно на 250 анализов.
Слабые варианты (ниже `PLANTNET_MIN_SCORE`) не показываются, а при уверенности Gemini ниже `MIN_CONFIDENCE` статус будет «неясно».
Перед публикацией проверьте условия использования Pl@ntNet.

Свою модель можно обучить ноутбуком `ml/train_plant_model.ipynb`. К серверу она пока не подключена.

## API

Каждый ответ имеет вид `{ "success": true, "data": ... }` или
`{ "success": false, "error": { "code", "message", "details" } }`. Тексты ошибок на русском.

| Метод | Путь | Назначение |
|---|---|---|
| GET | `/api/health` | состояние сервера и базы данных |
| GET, POST | `/api/plants` | список / создание растений |
| GET | `/api/plants/{id}` | одно растение |
| POST | `/api/sensors` | показание от ESP32 (заголовок `X-API-Key`, если задан `SENSOR_API_KEY`) |
| GET | `/api/plants/{id}/sensors?limit=200` | последние показания, от старых к новым |
| POST | `/api/analyze` | multipart: `image` + `plant_id`; анализ ИИ, результат сохраняется как наблюдение |
| GET | `/api/plants/{id}/observations` | наблюдения, сначала новые |
| GET | `/api/plants/{id}/compare` | два последних наблюдения + средние показания датчиков между ними |
| GET | `/uploads/{файл}` | сохранённые фотографии |

Статусы здоровья: `healthy` (здорово), `attention` (требует внимания), `critical` (критично), `unclear` (неясно).

Примечания: время хранится в UTC (`...Z`). Значение, которое датчик не смог считать, равно `null`, а не выдуманному числу.
Ответы ИИ - это возможные объяснения, а не диагнозы.

## Публикация
Добавьте адрес сайта в `CORS_ORIGINS` в `backend/.env` (например, `https://plant-memory.kg`) и при сборке фронтенда
укажите публичный адрес бэкенда в `VITE_API_BASE_URL`. `GEMINI_API_KEY` во фронтенд класть нельзя.
