import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { RequireAuth } from './components/RequireAuth'
import { LoadingState } from './components/UiStates'
import { AuthProvider } from './contexts/AuthContext'
import { ThemeProvider } from './contexts/ThemeContext'
import { AuthPage } from './pages/AuthPage'

const Dashboard = lazy(() =>
  import('./pages/Dashboard').then((module) => ({ default: module.Dashboard })),
)
const NewTakeFive = lazy(() =>
  import('./pages/NewTakeFive').then((module) => ({ default: module.NewTakeFive })),
)
const AssessmentDetail = lazy(() =>
  import('./pages/AssessmentDetail').then((module) => ({ default: module.AssessmentDetail })),
)
const Reports = lazy(() =>
  import('./pages/Reports').then((module) => ({ default: module.Reports })),
)
const TaskLists = lazy(() =>
  import('./pages/TaskLists').then((module) => ({ default: module.TaskLists })),
)

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<LoadingState label="Loading workspace..." />}>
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
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  )
}
