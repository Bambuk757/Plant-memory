# Plant Memory – фронтенд

React + Vite + TypeScript + Tailwind CSS. Интерфейс на русском языке.

## Запуск
```bash
cd frontend
npm install
cp .env.example .env     # укажите VITE_API_BASE_URL, если бэкенд не на :8000
npm run dev              # http://localhost:5173
```
`npm run build` проверяет типы и собирает проект для публикации.

## Структура
```
src/
  types/api.ts        Типы API (соответствуют backend/app/schemas.py)
  services/api.ts     ВСЕ запросы к бэкенду находятся здесь
  lib/format.ts       Даты, статусы здоровья (русские подписи), склонение слов
  hooks/              useAsync (загрузка/ошибка), useApiStatus (проверка связи с сервером)
  components/         Layout (боковое меню / нижняя панель), ui.tsx (Card, Loading, ErrorState, EmptyState, StatusBadge)
  pages/              Dashboard (готов), Placeholder (остальные страницы)
```
