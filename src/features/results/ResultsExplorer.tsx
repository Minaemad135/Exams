import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  CheckCircle2,
  Download,
  Eye,
  FileBarChart,
  Lock,
  Pencil,
  Search,
} from 'lucide-react'
import type { ResultRow } from '@/lib/analytics'
import { buildResultRows } from '@/lib/analytics'
import { exportResultsToExcel } from '@/lib/excelExport'
import { useDataStore } from '@/store/dataStore'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { Modal } from '@/components/ui/Modal'
import { ScoreInput } from '@/components/evaluation/ScoreInput'

type StatusFilter = 'all' | 'completed' | 'not-completed'
type SortKey = 'nameAsc' | 'nameDesc' | 'scoreHigh' | 'scoreLow'

interface ResultsExplorerProps {
  mode: 'admin' | 'evaluator'
  evaluatorId?: string
}

function percentOf(row: ResultRow): number {
  if (row.progress.maxScore === 0) return 0
  return (row.progress.score / row.progress.maxScore) * 100
}

export function ResultsExplorer({ mode, evaluatorId }: ResultsExplorerProps) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const students = useDataStore((s) => s.students)
  const evaluators = useDataStore((s) => s.evaluators)
  const levels = useDataStore((s) => s.levels)
  const tasks = useDataStore((s) => s.tasks)
  const periods = useDataStore((s) => s.periods)
  const evaluations = useDataStore((s) => s.evaluations)
  const fields = useDataStore((s) => s.fields)
  const saveScore = useDataStore((s) => s.saveScore)
  const submitEvaluation = useDataStore((s) => s.submitEvaluation)

  const [search, setSearch] = useState('')
  const [evaluatorFilter, setEvaluatorFilter] = useState('all')
  const [studentFilter, setStudentFilter] = useState('all')
  const [levelFilter, setLevelFilter] = useState('all')
  const [taskFilter, setTaskFilter] = useState('all')
  const [periodFilter, setPeriodFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [sort, setSort] = useState<SortKey>('nameAsc')
  const [detail, setDetail] = useState<ResultRow | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [exportNotice, setExportNotice] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)

  const rows = useMemo(() => {
    const scoped =
      mode === 'evaluator' && evaluatorId
        ? evaluations.filter((record) => record.evaluatorId === evaluatorId)
        : evaluations
    return buildResultRows({
      records: scoped,
      students,
      evaluators,
      levels,
      periods,
      tasks,
    })
  }, [mode, evaluatorId, evaluations, students, evaluators, levels, periods, tasks])

  const studentOptions = useMemo(() => {
    const map = new Map<string, ResultRow['student']>()
    rows.forEach((row) => map.set(row.student.id, row.student))
    return [...map.values()].sort((a, b) =>
      a.fullName.localeCompare(b.fullName),
    )
  }, [rows])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    const list = rows.filter((row) => {
      if (
        term &&
        !row.student.fullName.toLowerCase().includes(term) &&
        !row.student.studentId.toLowerCase().includes(term)
      ) {
        return false
      }
      if (evaluatorFilter !== 'all' && row.evaluator.id !== evaluatorFilter) {
        return false
      }
      if (studentFilter !== 'all' && row.student.id !== studentFilter) {
        return false
      }
      if (levelFilter !== 'all' && row.level?.id !== levelFilter) return false
      if (
        taskFilter !== 'all' &&
        !row.tasks.some((task) => task.id === taskFilter)
      ) {
        return false
      }
      if (periodFilter !== 'all' && row.period?.id !== periodFilter) {
        return false
      }
      if (statusFilter !== 'all') {
        const completed = row.progress.completed
        if (completed !== (statusFilter === 'completed')) return false
      }
      return true
    })

    return [...list].sort((a, b) => {
      switch (sort) {
        case 'nameDesc':
          return b.student.fullName.localeCompare(a.student.fullName)
        case 'scoreHigh':
          return percentOf(b) - percentOf(a)
        case 'scoreLow':
          return percentOf(a) - percentOf(b)
        case 'nameAsc':
        default:
          return a.student.fullName.localeCompare(b.student.fullName)
      }
    })
  }, [
    rows,
    search,
    evaluatorFilter,
    studentFilter,
    levelFilter,
    taskFilter,
    periodFilter,
    statusFilter,
    sort,
  ])

  const completedCount = filtered.filter((row) => row.progress.completed).length
  const fieldName = (fieldId: string) =>
    fields.find((field) => field.id === fieldId)?.name ?? '—'

  const statusLabel = (completed: boolean) =>
    t(completed ? 'evaluation.completed' : 'evaluation.notCompleted')

  const activeDetail = detail
    ? rows.find((row) => row.record.id === detail.record.id) ?? detail
    : null

  const handleAdminSave = async (
    row: ResultRow,
    taskId: string,
    fieldId: string,
    value: number | null,
  ) => {
    const result = await saveScore(
      {
        evaluatorId: row.record.evaluatorId,
        studentId: row.student.id,
        periodId: row.record.periodId,
        taskId,
        fieldId,
        value,
      },
      { allowClosed: true },
    )
    setNotice(result.ok ? null : `errors.${result.error}`)
  }

  const handleAdminSubmit = async (row: ResultRow) => {
    const result = await submitEvaluation(
      row.record.evaluatorId,
      row.student.id,
      row.record.periodId,
      { allowClosed: true },
    )
    setNotice(result.ok ? 'evaluation.submitSuccess' : `errors.${result.error}`)
  }

  const handleExport = async () => {
    if (filtered.length === 0 || exporting) return
    setExporting(true)
    setExportNotice(null)

    const filters: string[] = []
    if (search.trim()) {
      filters.push(`${t('exports.search')}: ${search.trim()}`)
    }
    if (evaluatorFilter !== 'all') {
      const evaluator = evaluators.find((item) => item.id === evaluatorFilter)
      if (evaluator) {
        filters.push(`${t('results.evaluator')}: ${evaluator.fullName}`)
      }
    }
    if (studentFilter !== 'all') {
      const student = students.find((item) => item.id === studentFilter)
      if (student) {
        filters.push(`${t('results.student')}: ${student.fullName}`)
      }
    }
    if (levelFilter !== 'all') {
      const level = levels.find((item) => item.id === levelFilter)
      if (level) {
        filters.push(`${t('results.level')}: ${level.name}`)
      }
    }
    if (taskFilter !== 'all') {
      const task = tasks.find((item) => item.id === taskFilter)
      if (task) {
        filters.push(`${t('results.task')}: ${task.name}`)
      }
    }
    if (periodFilter !== 'all') {
      const period = periods.find((item) => item.id === periodFilter)
      if (period) {
        filters.push(`${t('results.period')}: ${period.name}`)
      }
    }
    if (statusFilter !== 'all') {
      filters.push(
        `${t('results.status')}: ${t(
          statusFilter === 'completed'
            ? 'evaluation.completed'
            : 'evaluation.notCompleted',
        )}`,
      )
    }

    const sortLabels: Record<SortKey, string> = {
      nameAsc: t('results.sortNameAsc'),
      nameDesc: t('results.sortNameDesc'),
      scoreHigh: t('results.sortScoreHigh'),
      scoreLow: t('results.sortScoreLow'),
    }
    filters.push(`${t('results.sort')}: ${sortLabels[sort]}`)

    try {
      await exportResultsToExcel({
        rows: filtered,
        fields,
        language: i18n.language === 'ar' ? 'ar' : 'en',
        title: t(
          mode === 'admin' ? 'exports.titleAdmin' : 'exports.titleEvaluator',
        ),
        scope: t(
          mode === 'admin' ? 'exports.scopeAdmin' : 'exports.scopeEvaluator',
        ),
        filters,
        fileName: `sep-${mode}-results-${new Date()
          .toISOString()
          .slice(0, 10)}.xlsx`,
      })
      setExportNotice('exports.success')
    } catch {
      setExportNotice('exports.error')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t(mode === 'admin' ? 'nav.globalResults' : 'nav.myResults')}
        description={t(
          mode === 'admin' ? 'pages.globalResults' : 'pages.myResults',
        )}
        badge={
          <Badge tone="neutral">
            {t('results.count', { count: rows.length })}
          </Badge>
        }
        actions={
          <Button
            onClick={handleExport}
            disabled={exporting || filtered.length === 0}
          >
            <Download className="h-4 w-4" />
            {t(exporting ? 'exports.exporting' : 'exports.export')}
          </Button>
        }
      />

      <div className="grid gap-3 rounded-2xl border border-border bg-surface p-4 shadow-card sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('results.searchPlaceholder')}
            className="ps-9"
          />
        </div>

        {mode === 'admin' && (
          <Select
            value={evaluatorFilter}
            onChange={(event) => setEvaluatorFilter(event.target.value)}
            aria-label={t('results.evaluator')}
          >
            <option value="all">{t('results.allEvaluators')}</option>
            {evaluators.map((evaluator) => (
              <option key={evaluator.id} value={evaluator.id}>
                {evaluator.fullName}
              </option>
            ))}
          </Select>
        )}

        {mode === 'admin' && (
          <Select
            value={studentFilter}
            onChange={(event) => setStudentFilter(event.target.value)}
            aria-label={t('results.student')}
          >
            <option value="all">{t('results.allStudents')}</option>
            {students.map((student) => (
              <option key={student.id} value={student.id}>
                {student.fullName} ({student.studentId})
              </option>
            ))}
          </Select>
        )}

        {mode === 'evaluator' && (
          <Select
            value={studentFilter}
            onChange={(event) => setStudentFilter(event.target.value)}
            aria-label={t('results.student')}
          >
            <option value="all">{t('results.allStudents')}</option>
            {studentOptions.map((student) => (
              <option key={student.id} value={student.id}>
                {student.fullName} ({student.studentId})
              </option>
            ))}
          </Select>
        )}

        <Select
          value={levelFilter}
          onChange={(event) => setLevelFilter(event.target.value)}
          aria-label={t('results.level')}
        >
          <option value="all">{t('results.allLevels')}</option>
          {levels.map((level) => (
            <option key={level.id} value={level.id}>
              {level.name}
            </option>
          ))}
        </Select>

        <Select
          value={taskFilter}
          onChange={(event) => setTaskFilter(event.target.value)}
          aria-label={t('results.task')}
        >
          <option value="all">{t('results.allTasks')}</option>
          {tasks.map((task) => (
            <option key={task.id} value={task.id}>
              {task.name}
            </option>
          ))}
        </Select>

        <Select
          value={periodFilter}
          onChange={(event) => setPeriodFilter(event.target.value)}
          aria-label={t('results.period')}
        >
          <option value="all">{t('results.allPeriods')}</option>
          {periods.map((period) => (
            <option key={period.id} value={period.id}>
              {period.name}
            </option>
          ))}
        </Select>

        <Select
          value={statusFilter}
          onChange={(event) =>
            setStatusFilter(event.target.value as StatusFilter)
          }
          aria-label={t('results.status')}
        >
          <option value="all">{t('results.allStatuses')}</option>
          <option value="completed">{t('evaluation.completed')}</option>
          <option value="not-completed">{t('evaluation.notCompleted')}</option>
        </Select>

        <Select
          value={sort}
          onChange={(event) => setSort(event.target.value as SortKey)}
          aria-label={t('results.sort')}
        >
          <option value="nameAsc">{t('results.sortNameAsc')}</option>
          <option value="nameDesc">{t('results.sortNameDesc')}</option>
          <option value="scoreHigh">{t('results.sortScoreHigh')}</option>
          <option value="scoreLow">{t('results.sortScoreLow')}</option>
        </Select>
      </div>

      {exportNotice && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm ${
            exportNotice === 'exports.error'
              ? 'border-danger/30 bg-danger/10 text-danger'
              : 'border-success/30 bg-success/10 text-success'
          }`}
        >
          <span>{t(exportNotice)}</span>
          <button
            type="button"
            onClick={() => setExportNotice(null)}
            className="text-xs font-medium underline"
          >
            {t('common.close')}
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge tone="success">
          {t('evaluation.completed')}: {completedCount}
        </Badge>
        <Badge tone="neutral">
          {t('evaluation.notCompleted')}: {filtered.length - completedCount}
        </Badge>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={FileBarChart} title={t('results.empty')} />
      ) : (
        <div className="scrollbar-thin overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
          <table className="w-full min-w-[1040px] text-sm">
            <thead className="bg-muted/40 text-text-muted">
              <tr>
                <th className="px-4 py-3 text-start font-medium">
                  {t('results.student')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('results.level')}
                </th>
                {mode === 'admin' && (
                  <th className="px-4 py-3 text-start font-medium">
                    {t('results.evaluator')}
                  </th>
                )}
                <th className="px-4 py-3 text-start font-medium">
                  {t('results.period')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('results.score')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('results.taskScores')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('results.status')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('results.actions')}
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.record.id} className="border-t border-border">
                  <td className="px-4 py-3">
                    <p className="font-medium text-text">{row.student.fullName}</p>
                    <p className="text-xs text-text-muted">
                      {row.student.studentId}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone="primary">{row.level?.name ?? '—'}</Badge>
                  </td>
                  {mode === 'admin' && (
                    <td className="px-4 py-3 text-text-muted">
                      {row.evaluator.fullName}
                    </td>
                  )}
                  <td className="px-4 py-3 text-text-muted">
                    {row.period?.name ?? '—'}
                  </td>
                  <td className="px-4 py-3 font-medium text-text">
                    {row.progress.score} / {row.progress.maxScore}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {row.progress.tasks.map((entry) => (
                        <Badge
                          key={entry.task.id}
                          tone={entry.progress.complete ? 'success' : 'neutral'}
                        >
                          {entry.task.name}: {entry.progress.score}/
                          {entry.progress.maxScore}
                        </Badge>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      tone={row.progress.completed ? 'success' : 'neutral'}
                    >
                      {statusLabel(row.progress.completed)}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setNotice(null)
                        setDetail(row)
                      }}
                    >
                      <Eye className="h-4 w-4" />
                      {t('results.view')}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={Boolean(detail)}
        onClose={() => {
          setDetail(null)
          setNotice(null)
        }}
        title={t('results.detailTitle')}
        size="xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setDetail(null)}>
              {t('common.close')}
            </Button>
            {activeDetail &&
              mode === 'admin' &&
              activeDetail.progress.allComplete &&
              !activeDetail.progress.submitted && (
                <Button onClick={() => handleAdminSubmit(activeDetail)}>
                  <CheckCircle2 className="h-4 w-4" />
                  {t('results.markSubmitted')}
                </Button>
              )}
            {activeDetail &&
              mode === 'evaluator' &&
              activeDetail.period?.status === 'active' && (
                <Button
                  onClick={() => {
                    navigate(
                      `/evaluator/evaluation?student=${activeDetail.student.id}&period=${activeDetail.record.periodId}`,
                    )
                    setDetail(null)
                  }}
                >
                  <Pencil className="h-4 w-4" />
                  {t('results.editEvaluation')}
                </Button>
              )}
            {activeDetail &&
              mode === 'evaluator' &&
              activeDetail.period?.status !== 'active' && (
                <span className="inline-flex items-center gap-1.5 text-xs text-text-muted">
                  <Lock className="h-3.5 w-3.5" />
                  {t('results.periodClosed')}
                </span>
              )}
          </>
        }
      >
        {activeDetail && (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <p className="text-xs text-text-muted">{t('results.student')}</p>
                <p className="text-sm font-medium text-text">
                  {activeDetail.student.fullName}
                </p>
                <p className="text-xs text-text-muted">
                  {activeDetail.student.studentId}
                </p>
              </div>
              <div>
                <p className="text-xs text-text-muted">{t('results.level')}</p>
                <p className="text-sm font-medium text-text">
                  {activeDetail.level?.name ?? '—'}
                </p>
              </div>
              {mode === 'admin' && (
                <div>
                  <p className="text-xs text-text-muted">
                    {t('results.evaluator')}
                  </p>
                  <p className="text-sm font-medium text-text">
                    {activeDetail.evaluator.fullName}
                  </p>
                </div>
              )}
              <div>
                <p className="text-xs text-text-muted">{t('results.period')}</p>
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-text">
                  {activeDetail.period?.name ?? '—'}
                  <Badge
                    tone={
                      activeDetail.period?.status === 'active'
                        ? 'success'
                        : 'neutral'
                    }
                  >
                    {t(
                      activeDetail.period?.status === 'active'
                        ? 'periods.active'
                        : 'periods.closed',
                    )}
                  </Badge>
                </p>
              </div>
              <div>
                <p className="text-xs text-text-muted">{t('results.status')}</p>
                <Badge
                  tone={
                    activeDetail.progress.completed ? 'success' : 'neutral'
                  }
                >
                  {statusLabel(activeDetail.progress.completed)}
                </Badge>
              </div>
              <div>
                <p className="text-xs text-text-muted">
                  {t('results.overallScore')}
                </p>
                <p className="text-sm font-semibold text-text">
                  {activeDetail.progress.score} / {activeDetail.progress.maxScore}
                </p>
              </div>
            </div>

            {notice && (
              <div
                className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm ${
                  notice.startsWith('errors.')
                    ? 'border-danger/30 bg-danger/10 text-danger'
                    : 'border-success/30 bg-success/10 text-success'
                }`}
              >
                <span>{t(notice)}</span>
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
              {activeDetail.progress.tasks.map((entry) => (
                <div
                  key={entry.task.id}
                  className="rounded-xl border border-border p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-text">
                        {entry.task.name}
                      </p>
                      <p className="text-xs text-text-muted">
                        {t('results.taskTotal')}: {entry.progress.score} /{' '}
                        {entry.progress.maxScore}
                      </p>
                    </div>
                    <Badge
                      tone={entry.progress.complete ? 'success' : 'warning'}
                    >
                      {statusLabel(entry.progress.complete)}
                    </Badge>
                  </div>

                  <div className="mt-3 divide-y divide-border">
                    {entry.task.fields.map((field) => {
                      const value =
                        activeDetail.record.scores[entry.task.id]?.[
                          field.fieldId
                        ]
                      return (
                        <div
                          key={field.fieldId}
                          className="flex items-center justify-between gap-3 py-2 text-sm"
                        >
                          <span className="text-text">
                            {fieldName(field.fieldId)}
                          </span>
                          {mode === 'admin' ? (
                            <ScoreInput
                              value={typeof value === 'number' ? value : null}
                              max={field.maxScore}
                              label={fieldName(field.fieldId)}
                              onCommit={(next) =>
                                handleAdminSave(
                                  activeDetail,
                                  entry.task.id,
                                  field.fieldId,
                                  next,
                                )
                              }
                            />
                          ) : (
                            <span className="text-text-muted">
                              <span className="font-medium text-text">
                                {typeof value === 'number'
                                  ? value
                                  : t('results.notAvailable')}
                              </span>{' '}
                              / {field.maxScore}
                            </span>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>

            <p className="text-xs text-text-muted">
              {t('results.lastUpdated')}:{' '}
              {new Date(activeDetail.record.updatedAt).toLocaleString()}
            </p>
            {mode === 'admin' && (
              <p className="text-xs text-text-muted">
                {t('results.adminEditHint')}
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
