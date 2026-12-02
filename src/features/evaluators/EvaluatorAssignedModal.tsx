import { useTranslation } from 'react-i18next'
import type { Evaluator } from '@/types'
import { useDataStore } from '@/store/dataStore'
import { getAccessibleStudents } from '@/lib/permissions'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'

interface EvaluatorAssignedModalProps {
  open: boolean
  onClose: () => void
  evaluator: Evaluator | null
}

export function EvaluatorAssignedModal({
  open,
  onClose,
  evaluator,
}: EvaluatorAssignedModalProps) {
  const { t } = useTranslation()
  const students = useDataStore((s) => s.students)
  const levels = useDataStore((s) => s.levels)
  const assignments = useDataStore((s) => s.assignments)
  const evaluations = useDataStore((s) => s.evaluations)

  if (!evaluator) return null

  const assignment = assignments.find((a) => a.evaluatorId === evaluator.id)
  const accessible = getAccessibleStudents(
    evaluator.id,
    students,
    assignments,
  )
  const ownEvaluations = evaluations.filter(
    (e) => e.evaluatorId === evaluator.id,
  )
  const completedCount = ownEvaluations.filter((e) => e.submitted).length

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('evaluators.assignedStudents')}
      size="lg"
      footer={
        <Button variant="outline" onClick={onClose}>
          {t('common.close')}
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-medium text-text">{evaluator.fullName}</p>
          <Badge tone="primary">
            {t(
              assignment?.mode === 'all'
                ? 'evaluators.accessAll'
                : assignment?.mode === 'assigned'
                  ? 'evaluators.accessAssigned'
                  : 'evaluators.notAssigned',
            )}
          </Badge>
          <Badge tone="neutral">
            {t('assignments.count', { count: accessible.length })}
          </Badge>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-border bg-bg-subtle/50 p-3 text-center">
            <p className="text-lg font-semibold text-text">
              {accessible.length}
            </p>
            <p className="text-xs text-text-muted">
              {t('evaluators.assignedStudents')}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-bg-subtle/50 p-3 text-center">
            <p className="text-lg font-semibold text-text">
              {ownEvaluations.length}
            </p>
            <p className="text-xs text-text-muted">
              {t('evaluators.statsEvaluations')}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-bg-subtle/50 p-3 text-center">
            <p className="text-lg font-semibold text-text">{completedCount}</p>
            <p className="text-xs text-text-muted">
              {t('evalStatus.completed')}
            </p>
          </div>
        </div>

        {accessible.length === 0 ? (
          <p className="text-sm text-text-muted">
            {t('evaluators.noAssigned')}
          </p>
        ) : (
          <div className="scrollbar-thin overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="bg-muted/40 text-text-muted">
                <tr>
                  <th className="px-3 py-2 text-start font-medium">
                    {t('students.colName')}
                  </th>
                  <th className="px-3 py-2 text-start font-medium">
                    {t('students.colId')}
                  </th>
                  <th className="px-3 py-2 text-start font-medium">
                    {t('students.colLevel')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {accessible.map((student) => (
                  <tr key={student.id} className="border-t border-border">
                    <td className="px-3 py-2 text-text">{student.fullName}</td>
                    <td className="px-3 py-2 text-text-muted">
                      {student.studentId}
                    </td>
                    <td className="px-3 py-2">
                      <Badge tone="neutral">
                        {levels.find((l) => l.id === student.levelId)?.name ??
                          '—'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Modal>
  )
}
