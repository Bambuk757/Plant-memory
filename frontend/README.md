# Plant Memory – Frontend

React + Vite + TypeScript + Tailwind CSS.

## Run
```bash
cd frontend
npm install
cp .env.example .env     # set VITE_API_BASE_URL if the backend is not on :8000
npm run dev              # http://localhost:5173
```
`npm run build` type-checks and builds for production.

## Structure
```
src/
  types/api.ts        Shared API types (TEMPORARY until backend confirms)
  services/api.ts     ALL backend calls live here
  lib/format.ts       Date + status helpers
  hooks/              useAsync (loading/error), useApiStatus (health ping)
  components/         Layout (sidebar/bottom nav), ui.tsx (Card, Loading, ErrorState, EmptyState, StatusBadge)
  pages/              Dashboard (done), Placeholder (other routes)
```
