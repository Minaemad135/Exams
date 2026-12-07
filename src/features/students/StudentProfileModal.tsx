import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { LogIn } from 'lucide-react'
import type { Student } from '@/types'
import { useAuthStore } from '@/store/authStore'
import { useDataStore } from '@/store/dataStore'
import {
  getApplicableTasks,
  getEvaluationProgress,
  getStudentEvalSummary,
} from '@/lib/evaluation'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'

interface StudentProfileModalProps {
  open: boolean
  onClose: () => void
  student: Student | null
  onEdit: (student: Student) => void
}

export function StudentProfileModal({
  open,
  onClose,
  student,
  onEdit,
}: StudentProfileModalProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const loginAsStudent = useAuthStore((s) => s.loginAsStudent)
  const levels = useDataStore((s) => s.levels)
  const evaluators = useDataStore((s) => s.evaluators)
  const assignments = useDataStore((s) => s.assignments)
  const evaluations = useDataStore((s) => s.evaluations)
  const tasks = useDataStore((s) => s.tasks)
  const periods = useDataStore((s) => s.periods)
  const [loginError, setLoginError] = useState<string | null>(null)

  useEffect(() => {
    setLoginError(null)
  }, [student?.id])

  if (!student) return null

  const level = levels.find((l) => l.id === student.levelId)
  const summary = getStudentEvalSummary(student.id, evaluations)
  const currentPeriod = periods.find((period) => period.status === 'active')
  const assignedTasks = currentPeriod
    ? getApplicableTasks(tasks, student.levelId, currentPeriod.id)
    : []
  const previousScores = [...evaluations]
    .filter((record) => record.studentId === student.id)
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
    .slice(0, 4)

  const handleLoginAsStudent = async () => {
    setLoginError(null)
    const result = await loginAsStudent(student.id)
    if (result.ok) {
      onClose()
      navigate('/student/dashboard', { replace: true })
    } else {
      setLoginError(`login.${result.error}`)
    }
  }

  const assignedEvaluators = evaluators.filter((evaluator) => {
    const assignment = assignments.find((a) => a.evaluatorId === evaluator.id)
    if (!assignment) return false
    if (assignment.mode === 'all') return true
    return (
      assignment.levelIds.includes(student.levelId) ||
      assignment.studentIds.includes(student.id)
    )
  })

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('students.profileTitle')}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('common.close')}
          </Button>
          <Button variant="outline" onClick={handleLoginAsStudent}>
            <LogIn className="h-4 w-4" />
            {t('studentPortal.loginAsStudent')}
          </Button>
          <Button onClick={() => onEdit(student)}>{t('common.edit')}</Button>
        </>
      }
    >
      <div className="space-y-5">
        {loginError && (
          <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {t(loginError)}
          </p>
        )}
        <div className="flex items-center gap-4">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-lg font-semibold text-primary">
            {student.fullName.slice(0, 2)}
          </span>
          <div>
            <p className="text-lg font-semibold text-text">
              {student.fullName}
            </p>
            <p className="text-sm text-text-muted">
              {student.studentId} · {student.username}
            </p>
          </div>
          <div className="ms-auto flex flex-col items-end gap-1">
            <Badge tone={student.status === 'active' ? 'success' : 'neutral'}>
              {t(
                student.status === 'active'
                  ? 'common.active'
                  : 'common.inactive',
              )}
            </Badge>
            <Badge tone={summary.status === 'completed' ? 'success' : 'warning'}>
              {t(
                summary.status === 'completed'
                  ? 'evalStatus.completed'
                  : 'evalStatus.notCompleted',
              )}
            </Badge>
          </div>
        </div>

        <section>
          <h3 className="mb-2 text-sm font-semibold text-text">
            {t('students.personalInfo')}
          </h3>
          <dl className="grid gap-3 rounded-xl border border-border bg-bg-subtle/50 p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-text-muted">{t('students.level')}</dt>
              <dd className="font-medium text-text">
                {level?.name ?? t('students.none')}
              </dd>
            </div>
            <div>
              <dt className="text-text-muted">{t('students.evaluationStatus')}</dt>
              <dd className="font-medium text-text">
                {t(
                  summary.status === 'completed'
                    ? 'evalStatus.completed'
                    : 'evalStatus.notCompleted',
                )}
              </dd>
            </div>
            <div>
              <dt className="text-text-muted">{t('students.currentPeriod')}</dt>
              <dd className="font-medium text-text">
                {currentPeriod?.name ?? t('students.none')}
              </dd>
            </div>
            <div>
              <dt className="text-text-muted">{t('students.colScore')}</dt>
              <dd className="font-medium text-text">
                {summary.score ?? t('students.none')}
              </dd>
            </div>
          </dl>
        </section>

        <section>
          <h3 className="mb-2 text-sm font-semibold text-text">
            {t('students.assignedEvaluators')}
          </h3>
          {assignedEvaluators.length === 0 ? (
            <p className="text-sm text-text-muted">{t('students.noEvaluators')}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {assignedEvaluators.map((evaluator) => (
                <Badge key={evaluator.id} tone="primary">
                  {evaluator.fullName}
                </Badge>
              ))}
            </div>
          )}
        </section>

        <section>
          <h3 className="mb-2 text-sm font-semibold text-text">
            {t('students.assignedTasks')}
          </h3>
          {assignedTasks.length === 0 ? (
            <p className="text-sm text-text-muted">{t('students.noTasks')}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {assignedTasks.map((task) => (
                <Badge key={task.id} tone="neutral">
                  {task.name}
                </Badge>
              ))}
            </div>
          )}
        </section>

        <section>
          <h3 className="mb-2 text-sm font-semibold text-text">
            {t('students.previousScores')}
          </h3>
          {previousScores.length === 0 ? (
            <p className="text-sm text-text-muted">{t('students.noScores')}</p>
          ) : (
            <ul className="space-y-2">
              {previousScores.map((record) => {
                const period = periods.find((item) => item.id === record.periodId)
                const evaluator = evaluators.find(
                  (item) => item.id === record.evaluatorId,
                )
                const progress = getEvaluationProgress(
                  record,
                  getApplicableTasks(tasks, record.levelId, record.periodId),
                )
                return (
                  <li
                    key={record.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-bg-subtle/50 p-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-text">
                        {period?.name ?? '—'}
                      </p>
                      <p className="text-xs text-text-muted">
                        {evaluator?.fullName ?? '—'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-semibold text-text">
                        {progress.score} / {progress.maxScore}
                      </span>
                      <Badge
                        tone={progress.completed ? 'success' : 'warning'}
                      >
                        {t(
                          progress.completed
                            ? 'evaluation.completed'
                            : 'evaluation.notCompleted',
                        )}
                      </Badge>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </Modal>
  )
}
