import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CheckCircle2,
  EyeOff,
  RefreshCw,
  Send,
  Users,
} from 'lucide-react'
import type { EvaluationRecord } from '@/types'
import { useAuthStore } from '@/store/authStore'
import { useDataStore } from '@/store/dataStore'
import { getApplicableTasks, getEvaluationProgress } from '@/lib/evaluation'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Select'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'

type Notice = { tone: 'success' | 'danger'; message: string }

export function PublishResultsPage() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const periods = useDataStore((s) => s.periods)
  const levels = useDataStore((s) => s.levels)
  const students = useDataStore((s) => s.students)
  const evaluators = useDataStore((s) => s.evaluators)
  const tasks = useDataStore((s) => s.tasks)
  const evaluations = useDataStore((s) => s.evaluations)
  const publications = useDataStore((s) => s.publications)
  const publishLevel = useDataStore((s) => s.publishLevel)
  const unpublishLevel = useDataStore((s) => s.unpublishLevel)

  const defaultPeriodId =
    periods.find((period) => period.status === 'active')?.id ??
    periods[0]?.id ??
    ''
  const defaultLevelId =
    levels.find((level) =>
      students.some(
        (student) =>
          student.levelId === level.id && student.status === 'active',
      ),
    )?.id ??
    levels[0]?.id ??
    ''

  const [periodId, setPeriodId] = useState(defaultPeriodId)
  const [levelId, setLevelId] = useState(defaultLevelId)
  const [sources, setSources] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<Notice | null>(null)

  const activeStudents = useMemo(
    () =>
      students
        .filter(
          (student) =>
            student.levelId === levelId && student.status === 'active',
        )
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [students, levelId],
  )

  useEffect(() => {
    const next: Record<string, string> = {}
    for (const student of activeStudents) {
      const records = evaluations.filter(
        (record) =>
          record.studentId === student.id && record.periodId === periodId,
      )
      let best: EvaluationRecord | undefined
      let bestRank = -1
      for (const record of records) {
        const progress = getEvaluationProgress(
          record,
          getApplicableTasks(tasks, record.levelId, periodId),
        )
        const rank = (progress.completed ? 100000 : 0) + progress.score
        if (rank > bestRank) {
          bestRank = rank
          best = record
        }
      }
      if (best) next[student.id] = best.evaluatorId
    }
    setSources(next)
  }, [activeStudents, periodId, evaluations, tasks])

  const rows = useMemo(
    () =>
      activeStudents.map((student) => {
        const records = evaluations.filter(
          (record) =>
            record.studentId === student.id && record.periodId === periodId,
        )
        const options = records
          .map((record) => ({
            record,
            evaluator: evaluators.find(
              (evaluator) => evaluator.id === record.evaluatorId,
            ),
            progress: getEvaluationProgress(
              record,
              getApplicableTasks(tasks, record.levelId, periodId),
            ),
          }))
          .sort((a, b) => {
            if (a.progress.completed !== b.progress.completed) {
              return a.progress.completed ? -1 : 1
            }
            if (a.progress.score !== b.progress.score) {
              return b.progress.score - a.progress.score
            }
            return b.record.updatedAt.localeCompare(a.record.updatedAt)
          })

        const selected =
          options.find(
            (option) => option.record.evaluatorId === sources[student.id],
          ) ?? options[0]
        const progress =
          selected?.progress ??
          getEvaluationProgress(
            undefined,
            getApplicableTasks(tasks, student.levelId, periodId),
          )

        return { student, options, selected, progress }
      }),
    [
      activeStudents,
      evaluations,
      evaluators,
      tasks,
      periodId,
      sources,
    ],
  )

  const selectedPeriod = periods.find((period) => period.id === periodId)
  const selectedLevel = levels.find((level) => level.id === levelId)
  const publication = publications.find(
    (entry) => entry.periodId === periodId && entry.levelId === levelId,
  )

  const handlePublish = async () => {
    if (!user) return
    const wasPublished = Boolean(publication)
    const result = await publishLevel({
      periodId,
      levelId,
      sources,
      publishedBy: user.id,
    })
    setNotice(
      result.ok
        ? {
            tone: 'success',
            message: wasPublished
              ? 'publish.updateSuccess'
              : 'publish.publishSuccess',
          }
        : { tone: 'danger', message: `errors.${result.error}` },
    )
  }

  const handleUnpublish = async () => {
    const result = await unpublishLevel(periodId, levelId)
    setNotice(
      result.ok
        ? { tone: 'success', message: 'publish.unpublishSuccess' }
        : { tone: 'danger', message: `errors.${result.error}` },
    )
  }

  if (periods.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={t('nav.publishResults')}
          description={t('pages.publishResults')}
        />
        <EmptyState icon={Send} title={t('publish.noPeriods')} />
      </div>
    )
  }

  if (levels.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={t('nav.publishResults')}
          description={t('pages.publishResults')}
        />
        <EmptyState icon={Send} title={t('publish.noLevels')} />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.publishResults')}
        description={t('pages.publishResults')}
        badge={
          publication ? (
            <Badge tone="success">{t('publish.published')}</Badge>
          ) : (
            <Badge tone="warning">{t('publish.unpublished')}</Badge>
          )
        }
      />

      <div className="rounded-2xl border border-border bg-surface p-5 shadow-card">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="publish-period"
              className="mb-1 block text-xs text-text-muted"
            >
              {t('publish.period')}
            </label>
            <Select
              id="publish-period"
              value={periodId}
              onChange={(event) => {
                setNotice(null)
                setPeriodId(event.target.value)
              }}
            >
              {periods.map((period) => (
                <option key={period.id} value={period.id}>
                  {period.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label
              htmlFor="publish-level"
              className="mb-1 block text-xs text-text-muted"
            >
              {t('publish.level')}
            </label>
            <Select
              id="publish-level"
              value={levelId}
              onChange={(event) => {
                setNotice(null)
                setLevelId(event.target.value)
              }}
            >
              {levels.map((level) => (
                <option key={level.id} value={level.id}>
                  {level.name}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Badge tone={publication ? 'success' : 'warning'}>
              {t(publication ? 'publish.published' : 'publish.unpublished')}
            </Badge>
            {selectedPeriod && (
              <Badge tone="neutral">{selectedPeriod.name}</Badge>
            )}
            {selectedLevel && (
              <Badge tone="neutral">{selectedLevel.name}</Badge>
            )}
            {publication && (
              <span className="text-xs text-text-muted">
                {t('publish.entriesCount', {
                  count: publication.entries.length,
                })}{' '}
                · {new Date(publication.publishedAt).toLocaleString()}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {publication && (
              <Button variant="outline" onClick={handleUnpublish}>
                <EyeOff className="h-4 w-4" />
                {t('publish.unpublish')}
              </Button>
            )}
            <Button
              onClick={handlePublish}
              disabled={!user || activeStudents.length === 0}
            >
              {publication ? (
                <RefreshCw className="h-4 w-4" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              {t(publication ? 'publish.update' : 'publish.publish')}
            </Button>
          </div>
        </div>

        <div className="mt-4 space-y-1 text-xs text-text-muted">
          <p>{t('publish.entireLevelHint')}</p>
          <p>{t('publish.notCompletedHint')}</p>
          <p>{t('publish.editHint')}</p>
          <p className="inline-flex items-center gap-1.5">
            <EyeOff className="h-3.5 w-3.5" />
            {t('publish.identityHint')}
          </p>
        </div>
      </div>

      {notice && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm ${
            notice.tone === 'danger'
              ? 'border-danger/30 bg-danger/10 text-danger'
              : 'border-success/30 bg-success/10 text-success'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {notice.tone === 'success' && (
              <CheckCircle2 className="h-4 w-4" />
            )}
            {t(notice.message)}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs font-medium underline"
          >
            {t('common.close')}
          </button>
        </div>
      )}

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-text">
            {t('publish.reviewTitle')}
          </h2>
          <Badge tone="neutral">
            {t('publish.studentsCount', { count: activeStudents.length })}
          </Badge>
        </div>
        <p className="text-xs text-text-muted">{t('publish.reviewHint')}</p>
      </div>

      {activeStudents.length === 0 ? (
        <EmptyState icon={Users} title={t('publish.noStudents')} />
      ) : (
        <div className="scrollbar-thin overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
          <table className="w-full min-w-[980px] text-sm">
            <thead className="bg-muted/40 text-text-muted">
              <tr>
                <th className="px-4 py-3 text-start font-medium">
                  {t('publish.student')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('publish.source')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('publish.overall')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('publish.taskResults')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('publish.status')}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ student, options, selected, progress }) => (
                <tr key={student.id} className="border-t border-border">
                  <td className="px-4 py-3">
                    <p className="font-medium text-text">
                      {student.fullName}
                    </p>
                    <p className="text-xs text-text-muted">
                      {student.studentId}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    {options.length === 0 ? (
                      <span className="text-xs text-text-muted">
                        {t('publish.noRecords')}
                      </span>
                    ) : (
                      <Select
                        value={selected?.record.evaluatorId ?? ''}
                        onChange={(event) =>
                          setSources((prev) => ({
                            ...prev,
                            [student.id]: event.target.value,
                          }))
                        }
                        aria-label={t('publish.source')}
                      >
                        {options.map((option) => (
                          <option
                            key={option.record.evaluatorId}
                            value={option.record.evaluatorId}
                          >
                            {option.evaluator?.fullName ?? '—'} ·{' '}
                            {option.progress.score}/
                            {option.progress.maxScore} ·{' '}
                            {t(
                              option.progress.completed
                                ? 'publish.completed'
                                : 'publish.notCompleted',
                            )}
                          </option>
                        ))}
                      </Select>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {options.length === 0 ? (
                      <span className="text-xs text-text-muted">
                        {t('publish.notEvaluated')}
                      </span>
                    ) : (
                      <span className="font-medium text-text">
                        {progress.score} / {progress.maxScore}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {options.length === 0 ? (
                      <span className="text-xs text-text-muted">—</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {progress.tasks.map((entry) => (
                          <Badge
                            key={entry.task.id}
                            tone={
                              entry.progress.complete ? 'success' : 'neutral'
                            }
                          >
                            {entry.task.name}: {entry.progress.score}/
                            {entry.progress.maxScore}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      tone={progress.completed ? 'success' : 'warning'}
                    >
                      {t(
                        progress.completed
                          ? 'publish.completed'
                          : 'publish.notCompleted',
                      )}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
