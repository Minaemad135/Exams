import { useTranslation } from 'react-i18next'
import type { Student } from '@/types'
import { useDataStore } from '@/store/dataStore'
import { getStudentEvalSummary } from '@/lib/evaluation'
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
  const levels = useDataStore((s) => s.levels)
  const evaluators = useDataStore((s) => s.evaluators)
  const assignments = useDataStore((s) => s.assignments)
  const evaluations = useDataStore((s) => s.evaluations)

  if (!student) return null

  const level = levels.find((l) => l.id === student.levelId)
  const summary = getStudentEvalSummary(student.id, evaluations)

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
          <Button onClick={() => onEdit(student)}>{t('common.edit')}</Button>
        </>
      }
    >
      <div className="space-y-5">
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
              <dd className="font-medium text-text">{t('students.none')}</dd>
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
          <p className="text-sm text-text-muted">{t('students.noTasks')}</p>
        </section>

        <section>
          <h3 className="mb-2 text-sm font-semibold text-text">
            {t('students.previousScores')}
          </h3>
          <p className="text-sm text-text-muted">{t('students.noScores')}</p>
        </section>
      </div>
    </Modal>
  )
}
