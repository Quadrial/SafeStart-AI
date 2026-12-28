import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { RequireAuth } from './components/RequireAuth'
import { AuthProvider } from './contexts/AuthContext'
import { AuthPage } from './pages/AuthPage'
import { AssessmentDetail } from './pages/AssessmentDetail'
import { Dashboard } from './pages/Dashboard'
import { NewTakeFive } from './pages/NewTakeFive'
import { Reports } from './pages/Reports'
import { TaskLists } from './pages/TaskLists'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/signup" element={<AuthPage mode="signup" />} />
          <Route element={<RequireAuth />}>
            <Route element={<Layout />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/take-five/new" element={<NewTakeFive />} />
              <Route path="/assessments/:id" element={<AssessmentDetail />} />
              <Route path="/reports" element={<Reports />} />
              <Route path="/lists" element={<TaskLists />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
