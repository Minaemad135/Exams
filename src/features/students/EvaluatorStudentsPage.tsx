import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ClipboardCheck, Info, Lock, Search, Users } from 'lucide-react'
import type { Student } from '@/types'
import { useAuthStore } from '@/store/authStore'
import { useDataStore } from '@/store/dataStore'
import { getAccessibleStudents } from '@/lib/permissions'
import {
  findEvaluationRecord,
  getApplicableTasks,
  getEvaluationProgress,
} from '@/lib/evaluation'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'

export function EvaluatorStudentsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const students = useDataStore((s) => s.students)
  const levels = useDataStore((s) => s.levels)
  const tasks = useDataStore((s) => s.tasks)
  const periods = useDataStore((s) => s.periods)
  const assignments = useDataStore((s) => s.assignments)
  const evaluations = useDataStore((s) => s.evaluations)

  const [search, setSearch] = useState('')
  const [levelFilter, setLevelFilter] = useState('all')

  const activePeriod = periods.find((p) => p.status === 'active')

  const accessible = useMemo(
    () =>
      user ? getAccessibleStudents(user.id, students, assignments) : [],
    [user, students, assignments],
  )

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return accessible.filter((student) => {
      if (
        term &&
        !student.fullName.toLowerCase().includes(term) &&
        !student.studentId.toLowerCase().includes(term) &&
        !student.username.toLowerCase().includes(term)
      ) {
        return false
      }
      if (levelFilter !== 'all' && student.levelId !== levelFilter) {
        return false
      }
      return true
    })
  }, [accessible, search, levelFilter])

  const levelName = (id: string) =>
    levels.find((l) => l.id === id)?.name ?? '—'

  const progressFor = (student: Student) => {
    const record =
      user && activePeriod
        ? findEvaluationRecord(
            evaluations,
            user.id,
            student.id,
            activePeriod.id,
          )
        : undefined
    const applicable = activePeriod
      ? getApplicableTasks(tasks, student.levelId, activePeriod.id)
      : []
    return getEvaluationProgress(record, applicable)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.students')}
        description={t('pages.students')}
        badge={
          <Badge tone="primary">
            {t('assignments.count', { count: accessible.length })}
          </Badge>
        }
      />

      <div className="flex items-start gap-2 rounded-xl border border-border bg-bg-subtle/60 px-3 py-2 text-sm text-text-muted">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{t('students.accessNote')}</span>
      </div>

      {!activePeriod && (
        <div className="flex items-center gap-2 rounded-xl border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-warning">
          <Lock className="h-4 w-4" />
          {t('periods.noActive')}
        </div>
      )}

      <div className="grid gap-3 rounded-2xl border border-border bg-surface p-4 shadow-card sm:grid-cols-[1.6fr_1fr]">
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('students.searchPlaceholder')}
            className="ps-9"
          />
        </div>
        <Select
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
          aria-label={t('students.filterLevel')}
        >
          <option value="all">{t('students.filterLevel')}</option>
          {levels.map((level) => (
            <option key={level.id} value={level.id}>
              {level.name}
            </option>
          ))}
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Users} title={t('students.empty')} />
      ) : (
        <div className="scrollbar-thin overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="bg-muted/40 text-text-muted">
              <tr>
                <th className="px-4 py-3 text-start font-medium">
                  {t('students.colName')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('students.colId')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('students.colUsername')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('students.colLevel')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('evaluation.colScore')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('students.colEvaluation')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('common.actions')}
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((student) => {
                const progress = progressFor(student)
                return (
                  <tr key={student.id} className="border-t border-border">
                    <td className="px-4 py-3 font-medium text-text">
                      {student.fullName}
                    </td>
                    <td className="px-4 py-3 text-text-muted">
                      {student.studentId}
                    </td>
                    <td className="px-4 py-3 text-text-muted">
                      {student.username}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone="primary">
                        {levelName(student.levelId)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-text-muted">
                      {progress.totalFields > 0
                        ? `${progress.score} / ${progress.maxScore}`
                        : t('evaluation.notApplicable')}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={progress.completed ? 'success' : 'neutral'}>
                        {t(
                          progress.completed
                            ? 'evaluation.completed'
                            : 'evaluation.notCompleted',
                        )}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!activePeriod}
                        onClick={() =>
                          navigate(
                            `/evaluator/evaluation?student=${student.id}`,
                          )
                        }
                      >
                        <ClipboardCheck className="h-4 w-4" />
                        {t('evaluation.evaluate')}
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
