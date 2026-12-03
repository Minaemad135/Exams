import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Eye, LogIn } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { useDataStore } from '@/store/dataStore'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Select'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { StudentPublishedView } from './StudentPublishedView'

export function StudentPreviewPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const students = useDataStore((s) => s.students)
  const loginAsStudent = useAuthStore((s) => s.loginAsStudent)
  const [error, setError] = useState<string | null>(null)

  const sorted = [...students].sort((a, b) =>
    a.fullName.localeCompare(b.fullName),
  )
  const requested = params.get('student')
  const studentId =
    sorted.find((student) => student.id === requested)?.id ??
    sorted[0]?.id ??
    ''
  const student = sorted.find((entry) => entry.id === studentId)

  const handleLogin = () => {
    if (!student) return
    const result = loginAsStudent(student.id)
    if (result.ok) {
      navigate('/student/dashboard', { replace: true })
    } else {
      setError(
        result.error === 'notFound'
          ? 'errors.notFound'
          : 'login.invalidCredentials',
      )
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Eye className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-text">
                {t('studentPortal.previewTitle')}
              </p>
              <p className="mt-0.5 text-xs text-text-muted">
                {t('studentPortal.previewDescription')}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[220px]">
              <label
                htmlFor="preview-student"
                className="mb-1 block text-xs text-text-muted"
              >
                {t('studentPortal.selectStudent')}
              </label>
              <Select
                id="preview-student"
                value={studentId}
                onChange={(event) => {
                  setError(null)
                  setParams({ student: event.target.value })
                }}
              >
                {sorted.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.fullName} ({entry.studentId})
                  </option>
                ))}
              </Select>
            </div>
            <Button onClick={handleLogin} disabled={!student}>
              <LogIn className="h-4 w-4" />
              {t('studentPortal.loginAsStudent')}
            </Button>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-text-muted">
          <Badge tone="warning">{t('studentPortal.previewReadOnly')}</Badge>
          <span>{t('studentPortal.previewHint')}</span>
        </div>
        {error && (
          <p className="mt-3 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {t(error)}
          </p>
        )}
      </div>

      {student ? (
        <StudentPublishedView studentId={student.id} variant="dashboard" />
      ) : (
        <EmptyState
          icon={Eye}
          title={t('studentPortal.noStudentTitle')}
          body={t('studentPortal.noStudentBody')}
        />
      )}
    </div>
  )
}
