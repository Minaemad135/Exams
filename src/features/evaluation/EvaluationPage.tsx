import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Search,
  Users,
} from 'lucide-react'
import type { EvaluationRecord, Student, Task } from '@/types'
import { useAuthStore } from '@/store/authStore'
import { useDataStore } from '@/store/dataStore'
import { getAccessibleStudents } from '@/lib/permissions'
import {
  findEvaluationRecord,
  getApplicableTasks,
  getEvaluationProgress,
  getTaskProgress,
} from '@/lib/evaluation'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { SegmentedControl } from '@/components/ui/SegmentedControl'

type Mode = 'one' | 'all'
type StatusFilter = 'all' | 'completed' | 'not-completed'
type Notice = { tone: 'success' | 'danger'; message: string }

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase()
}

function isValidScore(draft: string, max: number): boolean {
  if (!/^\d+$/.test(draft)) return false
  const value = Number(draft)
  return Number.isInteger(value) && value >= 0 && value <= max
}

interface ScoreInputProps {
  value: number | null
  max: number
  label: string
  onCommit: (value: number | null) => void
}

function ScoreInput({ value, max, label, onCommit }: ScoreInputProps) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(value === null ? '' : String(value))

  useEffect(() => {
    setDraft(value === null ? '' : String(value))
  }, [value])

  const invalid = draft !== '' && !isValidScore(draft, max)

  return (
    <div className="flex items-center gap-2">
      <Input
        type="number"
        inputMode="numeric"
        min={0}
        max={max}
        step={1}
        value={draft}
        aria-label={label}
        onChange={(event) => {
          if (event.target.validity.badInput) {
            setDraft(value === null ? '' : String(value))
            return
          }
          const next = event.target.value
          setDraft(next)
          if (next === '') {
            onCommit(null)
          } else if (isValidScore(next, max)) {
            onCommit(Number(next))
          }
        }}
        onBlur={() => {
          if (invalid) setDraft(value === null ? '' : String(value))
        }}
        className={`w-24 text-center ${invalid ? 'border-danger' : ''}`}
      />
      <span className="text-sm text-text-muted">
        / {max}
      </span>
      <span className="sr-only">{t('evaluation.scoreHint')}</span>
    </div>
  )
}

interface TaskCardProps {
  task: Task
  record?: EvaluationRecord
  fieldName: (fieldId: string) => string
  onSave: (taskId: string, fieldId: string, value: number | null) => void
}

function TaskCard({ task, record, fieldName, onSave }: TaskCardProps) {
  const { t } = useTranslation()
  const progress = getTaskProgress(record, task)

  return (
    <div className="rounded-2xl border border-border bg-surface p-5 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-base font-semibold text-text">{task.name}</p>
          <p className="mt-0.5 text-xs text-text-muted">
            {t('evaluation.fieldsFilled', {
              filled: progress.filled,
              total: progress.total,
            })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={progress.complete ? 'success' : 'warning'}>
            {t(
              progress.complete
                ? 'evaluation.completed'
                : 'evaluation.notCompleted',
            )}
          </Badge>
          <Badge tone="neutral">
            {t('evaluation.total')}: {progress.score} / {progress.maxScore}
          </Badge>
        </div>
      </div>

      <div className="mt-3 divide-y divide-border">
        {task.fields.map((field) => (
          <div
            key={field.fieldId}
            className="flex flex-wrap items-center justify-between gap-3 py-2.5"
          >
            <div>
              <p className="text-sm font-medium text-text">
                {fieldName(field.fieldId)}
              </p>
              <p className="text-xs text-text-muted">
                {t('evaluation.max')}: {field.maxScore}
              </p>
            </div>
            <ScoreInput
              value={record?.scores[task.id]?.[field.fieldId] ?? null}
              max={field.maxScore}
              label={fieldName(field.fieldId)}
              onCommit={(value) => onSave(task.id, field.fieldId, value)}
            />
          </div>
        ))}
      </div>
    </div>
  )
}

export function EvaluationPage() {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const user = useAuthStore((s) => s.user)
  const students = useDataStore((s) => s.students)
  const levels = useDataStore((s) => s.levels)
  const tasks = useDataStore((s) => s.tasks)
  const fields = useDataStore((s) => s.fields)
  const periods = useDataStore((s) => s.periods)
  const assignments = useDataStore((s) => s.assignments)
  const evaluations = useDataStore((s) => s.evaluations)
  const saveScore = useDataStore((s) => s.saveScore)
  const submitEvaluation = useDataStore((s) => s.submitEvaluation)

  const [search, setSearch] = useState('')
  const [levelFilter, setLevelFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [mode, setMode] = useState<Mode>('one')
  const [taskIndex, setTaskIndex] = useState(0)
  const [notice, setNotice] = useState<Notice | null>(null)

  const periodParam = params.get('period')
  const activePeriod =
    periods.find((p) => p.id === periodParam) ??
    periods.find((p) => p.isActive) ??
    periods[0]

  const openStudent = (id: string) => {
    if (activePeriod) {
      setParams({ student: id, period: activePeriod.id })
    } else {
      setParams({ student: id })
    }
  }

  const accessible = useMemo(() => {
    if (!user) return []
    return [...getAccessibleStudents(user.id, students, assignments)].sort(
      (a, b) => a.fullName.localeCompare(b.fullName),
    )
  }, [user, students, assignments])

  const selectedId = params.get('student')
  const selected = accessible.find((s) => s.id === selectedId)

  useEffect(() => {
    setTaskIndex(0)
    setNotice(null)
  }, [selectedId])

  const levelName = (id: string) =>
    levels.find((level) => level.id === id)?.name ?? '—'
  const fieldName = (fieldId: string) =>
    fields.find((field) => field.id === fieldId)?.name ?? '—'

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
      if (statusFilter !== 'all') {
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
        const progress = getEvaluationProgress(record, applicable)
        if (progress.completed !== (statusFilter === 'completed')) {
          return false
        }
      }
      return true
    })
  }, [
    accessible,
    search,
    levelFilter,
    statusFilter,
    user,
    activePeriod,
    evaluations,
    tasks,
  ])

  if (!activePeriod) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={t('nav.evaluation')}
          description={t('pages.evaluation')}
        />
        <EmptyState icon={ClipboardCheck} title={t('evaluation.noPeriod')} />
      </div>
    )
  }

  if (!selected || !user) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={t('nav.evaluation')}
          description={t('evaluation.selectHint')}
          badge={<Badge tone="primary">{activePeriod.name}</Badge>}
        />

        <div className="grid gap-3 rounded-2xl border border-border bg-surface p-4 shadow-card sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('evaluation.searchPlaceholder')}
              className="ps-9"
            />
          </div>
          <Select
            value={levelFilter}
            onChange={(event) => setLevelFilter(event.target.value)}
            aria-label={t('evaluation.filterLevel')}
          >
            <option value="all">{t('evaluation.filterLevel')}</option>
            {levels.map((level) => (
              <option key={level.id} value={level.id}>
                {level.name}
              </option>
            ))}
          </Select>
          <Select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as StatusFilter)
            }
            aria-label={t('evaluation.filterStatus')}
          >
            <option value="all">{t('evaluation.filterStatus')}</option>
            <option value="completed">{t('evaluation.completed')}</option>
            <option value="not-completed">{t('evaluation.notCompleted')}</option>
          </Select>
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon={Users} title={t('evaluation.noStudents')} />
        ) : (
          <div className="scrollbar-thin overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-muted/40 text-text-muted">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">
                    {t('evaluation.colName')}
                  </th>
                  <th className="px-4 py-3 text-start font-medium">
                    {t('evaluation.colId')}
                  </th>
                  <th className="px-4 py-3 text-start font-medium">
                    {t('evaluation.colLevel')}
                  </th>
                  <th className="px-4 py-3 text-start font-medium">
                    {t('evaluation.colScore')}
                  </th>
                  <th className="px-4 py-3 text-start font-medium">
                    {t('evaluation.colProgress')}
                  </th>
                  <th className="px-4 py-3 text-start font-medium">
                    {t('evaluation.colStatus')}
                  </th>
                  <th className="px-4 py-3 text-start font-medium">
                    {t('evaluation.colActions')}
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
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${progress.percent}%` }}
                            />
                          </div>
                          <span className="text-xs text-text-muted">
                            {progress.percent}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          tone={progress.completed ? 'success' : 'neutral'}
                        >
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
                          onClick={() => openStudent(student.id)}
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

  const selectedRecord = findEvaluationRecord(
    evaluations,
    user.id,
    selected.id,
    activePeriod.id,
  )
  const selectedTasks = getApplicableTasks(
    tasks,
    selected.levelId,
    activePeriod.id,
  )
  const progress = getEvaluationProgress(selectedRecord, selectedTasks)
  const currentIndex = Math.min(
    taskIndex,
    Math.max(selectedTasks.length - 1, 0),
  )
  const currentTask = selectedTasks[currentIndex]
  const selectedIndex = accessible.findIndex((s) => s.id === selected.id)
  const prevStudent =
    selectedIndex > 0 ? accessible[selectedIndex - 1] : undefined
  const nextStudent =
    selectedIndex >= 0 && selectedIndex < accessible.length - 1
      ? accessible[selectedIndex + 1]
      : undefined

  const handleSave = (
    taskId: string,
    fieldId: string,
    value: number | null,
  ) => {
    const result = saveScore({
      evaluatorId: user.id,
      studentId: selected.id,
      periodId: activePeriod.id,
      taskId,
      fieldId,
      value,
    })
    if (!result.ok) {
      setNotice({ tone: 'danger', message: `errors.${result.error}` })
    } else {
      setNotice(null)
    }
  }

  const handleSubmit = () => {
    const result = submitEvaluation(user.id, selected.id, activePeriod.id)
    if (result.ok) {
      setNotice({ tone: 'success', message: 'evaluation.submitSuccess' })
    } else {
      setNotice({ tone: 'danger', message: `errors.${result.error}` })
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" size="sm" onClick={() => setParams({})}>
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          {t('evaluation.back')}
        </Button>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!prevStudent}
            onClick={() => prevStudent && openStudent(prevStudent.id)}
          >
            <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
            {t('evaluation.prevStudent')}
          </Button>
          <span className="text-xs text-text-muted">
            {selectedIndex + 1} / {accessible.length}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={!nextStudent}
            onClick={() => nextStudent && openStudent(nextStudent.id)}
          >
            {t('evaluation.nextStudent')}
            <ChevronRight className="h-4 w-4 rtl:rotate-180" />
          </Button>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-surface p-5 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-lg font-semibold text-primary">
              {initials(selected.fullName)}
            </span>
            <div>
              <p className="text-lg font-semibold text-text">
                {selected.fullName}
              </p>
              <p className="text-sm text-text-muted">
                {selected.studentId} · {selected.username}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="primary">{levelName(selected.levelId)}</Badge>
            <Badge tone="neutral">{activePeriod.name}</Badge>
            <Badge tone={progress.completed ? 'success' : 'neutral'}>
              {t(
                progress.completed
                  ? 'evaluation.completed'
                  : 'evaluation.notCompleted',
              )}
            </Badge>
          </div>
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

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-card">
          <p className="text-xs text-text-muted">
            {t('evaluation.overallScore')}
          </p>
          <p className="mt-1 text-2xl font-semibold text-text">
            {progress.score}
            <span className="text-sm font-normal text-text-muted">
              {' '}
              / {progress.maxScore}
            </span>
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-card">
          <p className="text-xs text-text-muted">
            {t('evaluation.completedTasks')}
          </p>
          <p className="mt-1 text-2xl font-semibold text-text">
            {progress.completedTasks}
            <span className="text-sm font-normal text-text-muted">
              {' '}
              / {progress.totalTasks}
            </span>
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-card">
          <p className="text-xs text-text-muted">
            {t('evaluation.incompleteTasks')}
          </p>
          <p className="mt-1 text-2xl font-semibold text-text">
            {progress.incompleteTasks}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-card">
          <p className="text-xs text-text-muted">{t('evaluation.progress')}</p>
          <p className="mt-1 text-2xl font-semibold text-text">
            {progress.percent}%
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl<Mode>
          options={[
            { value: 'one', label: t('evaluation.modeOne') },
            { value: 'all', label: t('evaluation.modeAll') },
          ]}
          value={mode}
          onChange={setMode}
          className="w-full max-w-md"
        />
        <p className="text-xs text-text-muted">{t('evaluation.autoSave')}</p>
      </div>

      {selectedTasks.length === 0 ? (
        <EmptyState icon={ClipboardCheck} title={t('evaluation.noTasks')} />
      ) : mode === 'one' && currentTask ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              variant="outline"
              size="sm"
              disabled={currentIndex === 0}
              onClick={() => setTaskIndex(Math.max(currentIndex - 1, 0))}
            >
              <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
              {t('evaluation.prevTask')}
            </Button>
            <p className="text-sm font-medium text-text">
              {t('evaluation.taskOf', {
                current: currentIndex + 1,
                total: selectedTasks.length,
              })}
            </p>
            <Button
              variant="outline"
              size="sm"
              disabled={currentIndex >= selectedTasks.length - 1}
              onClick={() =>
                setTaskIndex(
                  Math.min(currentIndex + 1, selectedTasks.length - 1),
                )
              }
            >
              {t('evaluation.nextTask')}
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            </Button>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{
                width: `${((currentIndex + 1) / selectedTasks.length) * 100}%`,
              }}
            />
          </div>
          <TaskCard
            task={currentTask}
            record={selectedRecord}
            fieldName={fieldName}
            onSave={handleSave}
          />
        </div>
      ) : (
        <div className="space-y-4">
          {selectedTasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              record={selectedRecord}
              fieldName={fieldName}
              onSave={handleSave}
            />
          ))}
        </div>
      )}

      <div className="rounded-2xl border border-border bg-surface p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-text">
              {t('evaluation.overallScore')}: {progress.score} /{' '}
              {progress.maxScore}
            </p>
            <p className="mt-0.5 text-xs text-text-muted">
              {progress.submitted && progress.allComplete
                ? t('evaluation.submitted')
                : t('evaluation.submitHint')}
            </p>
          </div>
          <Button
            onClick={handleSubmit}
            disabled={
              !progress.allComplete ||
              (progress.submitted && progress.allComplete)
            }
          >
            <CheckCircle2 className="h-4 w-4" />
            {progress.submitted && progress.allComplete
              ? t('evaluation.submitted')
              : t('evaluation.submit')}
          </Button>
        </div>
      </div>
    </div>
  )
}
