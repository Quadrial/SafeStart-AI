import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { AssessmentDetail } from './pages/AssessmentDetail'
import { Dashboard } from './pages/Dashboard'
import { NewTakeFive } from './pages/NewTakeFive'
import { Reports } from './pages/Reports'

export default function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/take-five/new" element={<NewTakeFive />} />
          <Route path="/assessments/:id" element={<AssessmentDetail />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  )
}
