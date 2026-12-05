import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import PlantProfile from './pages/PlantProfile'
import Plants from './pages/Plants'
import Placeholder from './pages/Placeholder'
import Timeline from './pages/Timeline'
import Environment from './pages/Environment'
import Scan from './pages/Scan'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="plants" element={<Plants />} />
        <Route path="plants/:id" element={<PlantProfile />} />
        <Route path="scan" element={<Scan />} />
        <Route path="timeline" element={<Timeline />} />
        <Route path="timeline/:id" element={<Timeline />} />
        <Route path="environment" element={<Environment />} />
        <Route path="*" element={<Placeholder title="Страница не найдена" />} />
      </Route>
    </Routes>
  )
}
