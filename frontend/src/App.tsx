import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Placeholder from './pages/Placeholder'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="plants" element={<Placeholder title="Plants" />} />
        <Route path="plants/:id" element={<Placeholder title="Plant profile" />} />
        <Route path="scan" element={<Placeholder title="AI camera scan" />} />
        <Route path="timeline" element={<Placeholder title="Memory timeline" />} />
        <Route path="environment" element={<Placeholder title="Environment monitoring" />} />
        <Route path="*" element={<Placeholder title="Page not found" />} />
      </Route>
    </Routes>
  )
}
