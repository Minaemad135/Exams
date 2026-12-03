import { useTranslation } from 'react-i18next'
import {
  CalendarRange,
  CheckCircle2,
  GraduationCap,
  ListChecks,
} from 'lucide-react'
import { useDataStore } from '@/store/dataStore'
import { getLatestPublishedResult } from '@/lib/publication'
import { PageHeader } from '@/components/ui/PageHeader'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'

interface StudentPublishedViewProps {
  studentId: string
  variant?: 'dashboard' | 'results'
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase()
}

export function StudentPublishedView({
  studentId,
  variant = 'dashboard',
}: StudentPublishedViewProps) {
  const { t, i18n } = useTranslation()
  const students = useDataStore((s) => s.students)
  const levels = useDataStore((s) => s.levels)
  const periods = useDataStore((s) => s.periods)
  const publications = useDataStore((s) => s.publications)

  const student = students.find((entry) => entry.id === studentId)
  const level = levels.find((entry) => entry.id === student?.levelId)
  const published = student
    ? getLatestPublishedResult(publications, periods, student.id)
    : undefined

  const formatDate = (value?: string) => {
    if (!value) return t('studentPortal.noDate')
    return new Date(`${value}T00:00:00`).toLocaleDateString(i18n.language)
  }

  if (!student) {
    return (
      <EmptyState
        icon={GraduationCap}
        title={t('studentPortal.noStudentTitle')}
        body={t('studentPortal.noStudentBody')}
      />
    )
  }

  const entry = published?.entry
  const percent =
    entry && entry.maxScore > 0
      ? Math.round((entry.overallScore / entry.maxScore) * 100)
      : 0
  const completedTasks =
    entry?.tasks.filter((task) => task.completed).length ?? 0

  return (
    <div className="space-y-6">
      <PageHeader
        title={t(
          variant === 'results'
            ? 'studentPortal.resultsTitle'
            : 'studentPortal.dashboardTitle',
        )}
        description={t(
          variant === 'results'
            ? 'studentPortal.resultsDescription'
            : 'studentPortal.dashboardDescription',
        )}
        badge={<Badge tone="primary">{level?.name ?? '—'}</Badge>}
      />

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-5 shadow-card">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-lg font-semibold text-primary">
            {initials(student.fullName)}
          </span>
          <div>
            <p className="text-lg font-semibold text-text">
              {student.fullName}
            </p>
            <p className="text-sm text-text-muted">
              {t('studentPortal.studentId')}: {student.studentId}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="neutral">{level?.name ?? '—'}</Badge>
          {entry && (
            <Badge tone={entry.completed ? 'success' : 'warning'}>
              {t(
                entry.completed
                  ? 'studentPortal.completed'
                  : 'studentPortal.notCompleted',
              )}
            </Badge>
          )}
        </div>
      </div>

      {!published || !entry ? (
        <EmptyState
          icon={GraduationCap}
          title={t('studentPortal.noPublishedTitle')}
          body={t('studentPortal.noPublishedBody')}
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-border bg-surface p-4 shadow-card">
              <p className="text-xs text-text-muted">
                {t('studentPortal.overallScore')}
              </p>
              <p className="mt-1 text-2xl font-semibold text-text">
                {entry.overallScore}
                <span className="text-sm font-normal text-text-muted">
                  {' '}
                  / {entry.maxScore}
                </span>
              </p>
              <p className="mt-1 text-xs text-text-muted">{percent}%</p>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-4 shadow-card">
              <p className="text-xs text-text-muted">
                {t('studentPortal.completedTasks')}
              </p>
              <p className="mt-1 text-2xl font-semibold text-text">
                {completedTasks}
                <span className="text-sm font-normal text-text-muted">
                  {' '}
                  / {entry.tasks.length}
                </span>
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-4 shadow-card">
              <p className="text-xs text-text-muted">
                {t('studentPortal.latestPeriod')}
              </p>
              <p className="mt-1 text-sm font-semibold text-text">
                {published.period.name}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-4 shadow-card">
              <p className="text-xs text-text-muted">
                {t('studentPortal.periodDates')}
              </p>
              <p className="mt-1 text-sm font-semibold text-text">
                {formatDate(published.period.startDate)}
              </p>
              <p className="text-xs text-text-muted">
                {formatDate(published.period.endDate)}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5 shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <CalendarRange className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-text">
                    {published.period.name}
                  </p>
                  <p className="text-xs text-text-muted">
                    {formatDate(published.period.startDate)} —{' '}
                    {formatDate(published.period.endDate)}
                  </p>
                </div>
              </div>
              <Badge tone={entry.completed ? 'success' : 'warning'}>
                {t(
                  entry.completed
                    ? 'studentPortal.completed'
                    : 'studentPortal.notCompleted',
                )}
              </Badge>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <ListChecks className="h-5 w-5 text-primary" />
              <h2 className="text-base font-semibold text-text">
                {t('studentPortal.taskResults')}
              </h2>
            </div>
            {entry.tasks.length === 0 ? (
              <EmptyState
                icon={ListChecks}
                title={t('studentPortal.noTasks')}
              />
            ) : (
              entry.tasks.map((task) => {
                const taskPercent =
                  task.maxScore > 0
                    ? Math.round((task.score / task.maxScore) * 100)
                    : 0
                return (
                  <div
                    key={task.taskId}
                    className="rounded-2xl border border-border bg-surface p-5 shadow-card"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-text">
                          {task.name}
                        </p>
                        <p className="mt-0.5 text-xs text-text-muted">
                          {t('studentPortal.taskScore')}: {task.score} /{' '}
                          {task.maxScore}
                        </p>
                      </div>
                      <Badge tone={task.completed ? 'success' : 'warning'}>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {t(
                          task.completed
                            ? 'studentPortal.taskCompleted'
                            : 'studentPortal.taskNotCompleted',
                        )}
                      </Badge>
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${taskPercent}%` }}
                        />
                      </div>
                      <span className="text-xs text-text-muted">
                        {taskPercent}%
                      </span>
                    </div>
                  </div>
                )
              })
            )}
          </div>

          <p className="text-xs text-text-muted">
            {t('studentPortal.publishedOn')}:{' '}
            {new Date(published.publication.publishedAt).toLocaleString(
              i18n.language,
            )}
          </p>
        </>
      )}
    </div>
  )
}
