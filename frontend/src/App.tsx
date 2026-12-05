import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Placeholder from './pages/Placeholder'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="plants" element={<Placeholder title="Растения" />} />
        <Route path="plants/:id" element={<Placeholder title="Профиль растения" />} />
        <Route path="scan" element={<Placeholder title="Сканирование с помощью ИИ" />} />
        <Route path="timeline" element={<Placeholder title="Хроника наблюдений" />} />
        <Route path="environment" element={<Placeholder title="Мониторинг среды" />} />
        <Route path="*" element={<Placeholder title="Страница не найдена" />} />
      </Route>
    </Routes>
  )
}
