import { useEffect } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Loader2 } from 'lucide-react'
import { usePreferences } from '@/hooks/usePreferences'
import { useAuthStore } from '@/store/authStore'
import { roleHome } from '@/lib/navigation'
import { RequireAuth } from '@/components/layout/RequireAuth'
import { AppLayout } from '@/components/layout/AppLayout'
import { StudentLoginPage } from '@/features/auth/StudentLoginPage'
import { StaffLoginPage } from '@/features/auth/StaffLoginPage'
import { AdminSetupPage } from '@/features/auth/AdminSetupPage'
import { AdminDashboard } from '@/features/dashboard/AdminDashboard'
import { EvaluatorDashboard } from '@/features/dashboard/EvaluatorDashboard'
import { StudentDashboard } from '@/features/dashboard/StudentDashboard'
import { AdminStudentsPage } from '@/features/students/AdminStudentsPage'
import { EvaluatorStudentsPage } from '@/features/students/EvaluatorStudentsPage'
import { StudentPreviewPage } from '@/features/student/StudentPreviewPage'
import { LevelsPage } from '@/features/levels/LevelsPage'
import { TasksPage } from '@/features/tasks/TasksPage'
import { FieldsPage } from '@/features/fields/FieldsPage'
import { EvaluatorsPage } from '@/features/evaluators/EvaluatorsPage'
import { AssignmentsPage } from '@/features/assignments/AssignmentsPage'
import { PeriodsPage } from '@/features/periods/PeriodsPage'
import { GlobalResultsPage } from '@/features/results/GlobalResultsPage'
import { PublishResultsPage } from '@/features/publish/PublishResultsPage'
import { EvaluationPage } from '@/features/evaluation/EvaluationPage'
import { MyResultsPage } from '@/features/results/MyResultsPage'
import { StudentResultsPage } from '@/features/results/StudentResultsPage'
import { SettingsPage } from '@/features/settings/SettingsPage'

function RootRedirect() {
  const user = useAuthStore((s) => s.user)
  return <Navigate to={user ? roleHome[user.role] : '/login'} replace />
}

export default function App() {
  const { t } = useTranslation()
  usePreferences()
  const initialize = useAuthStore((s) => s.initialize)
  const initialized = useAuthStore((s) => s.initialized)

  useEffect(() => {
    void initialize()
  }, [initialize])

  if (!initialized) {
    return (
      <div className="grid min-h-screen place-items-center bg-bg text-sm text-text-muted">
        <span className="inline-flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t('common.loading')}
        </span>
      </div>
    )
  }

  return (
    <HashRouter>
      <Routes>
        <Route path="/login" element={<StudentLoginPage />} />
        <Route path="/staff/login" element={<StaffLoginPage />} />
        <Route path="/setup" element={<AdminSetupPage />} />
        <Route path="/" element={<RootRedirect />} />

        <Route element={<RequireAuth role="admin" />}>
          <Route path="/admin" element={<AppLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="students" element={<AdminStudentsPage />} />
            <Route path="preview" element={<StudentPreviewPage />} />
            <Route path="levels" element={<LevelsPage />} />
            <Route path="tasks" element={<TasksPage />} />
            <Route path="fields" element={<FieldsPage />} />
            <Route path="evaluators" element={<EvaluatorsPage />} />
            <Route path="assignments" element={<AssignmentsPage />} />
            <Route path="periods" element={<PeriodsPage />} />
            <Route path="results" element={<GlobalResultsPage />} />
            <Route path="publish" element={<PublishResultsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
        </Route>

        <Route element={<RequireAuth role="evaluator" />}>
          <Route path="/evaluator" element={<AppLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<EvaluatorDashboard />} />
            <Route path="students" element={<EvaluatorStudentsPage />} />
            <Route path="evaluation" element={<EvaluationPage />} />
            <Route path="results" element={<MyResultsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
        </Route>

        <Route element={<RequireAuth role="student" />}>
          <Route path="/student" element={<AppLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<StudentDashboard />} />
            <Route path="results" element={<StudentResultsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<RootRedirect />} />
      </Routes>
    </HashRouter>
  )
}
