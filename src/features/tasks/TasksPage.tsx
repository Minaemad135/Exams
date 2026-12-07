import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CalendarRange,
  ClipboardList,
  Pencil,
  Plus,
  Power,
  Search,
  Trash2,
  Upload,
} from 'lucide-react'
import type { AccountStatus, Task } from '@/types'
import { useDataStore } from '@/store/dataStore'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import {
  ImportDialog,
  type ImportValidationRow,
} from '@/components/import/ImportDialog'
import { TaskFormModal } from './TaskFormModal'

type Notice = { tone: 'success' | 'danger'; message: string }

function splitLevels(value: string): string[] {
  return value
    .split(/[,;،]/)
    .map((v) => v.trim())
    .filter(Boolean)
}

export function TasksPage() {
  const { t } = useTranslation()
  const tasks = useDataStore((s) => s.tasks)
  const fields = useDataStore((s) => s.fields)
  const levels = useDataStore((s) => s.levels)
  const periods = useDataStore((s) => s.periods)
  const addField = useDataStore((s) => s.addField)
  const addTask = useDataStore((s) => s.addTask)
  const setTaskStatus = useDataStore((s) => s.setTaskStatus)
  const deleteTask = useDataStore((s) => s.deleteTask)

  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<'all' | 'common' | 'level'>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | AccountStatus>('all')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Task | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return tasks.filter((task) => {
      if (term && !task.name.toLowerCase().includes(term)) return false
      if (typeFilter !== 'all' && task.type !== typeFilter) return false
      if (statusFilter !== 'all' && task.status !== statusFilter) return false
      return true
    })
  }, [tasks, search, typeFilter, statusFilter])

  const fieldName = (fieldId: string) =>
    fields.find((f) => f.id === fieldId)?.name ?? '—'
  const levelName = (levelId: string) =>
    levels.find((l) => l.id === levelId)?.name ?? '—'
  const periodName = (periodId: string) =>
    periods.find((p) => p.id === periodId)?.name ?? '—'
  const totalOf = (task: Task) =>
    task.fields.reduce((sum, f) => sum + f.maxScore, 0)

  const openAdd = () => {
    setEditing(null)
    setFormOpen(true)
  }
  const openEdit = (task: Task) => {
    setEditing(task)
    setFormOpen(true)
  }

  const toggleStatus = async (task: Task) => {
    const next: AccountStatus =
      task.status === 'active' ? 'inactive' : 'active'
    const result = await setTaskStatus(task.id, next)
    if (!result.ok) {
      setNotice({ tone: 'danger', message: `errors.${result.error}` })
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    const result = await deleteTask(deleteTarget.id)
    if (!result.ok) {
      setNotice({ tone: 'danger', message: `errors.${result.error}` })
    }
  }

  const validateImport = useCallback(
    (rows: Record<string, string>[]): ImportValidationRow[] => {
      const periodMap = new Map(
        periods.map((p) => [p.name.trim().toLowerCase(), p.id]),
      )
      const levelMap = new Map(
        levels.map((l) => [l.name.trim().toLowerCase(), l.id]),
      )
      const existingTaskNames = new Set(
        tasks.map((task) => task.name.trim().toLowerCase()),
      )

      const groups = new Map<string, number[]>()
      rows.forEach((row, index) => {
        const key = row.task?.trim().toLowerCase() || `__row_${index}`
        const list = groups.get(key) ?? []
        list.push(index)
        groups.set(key, list)
      })

      const errorsByRow: string[][] = rows.map(() => [])

      rows.forEach((row, index) => {
        const errors = errorsByRow[index]
        if (!row.task?.trim()) {
          errors.push(
            t('import.errRequired', { field: t('import.fieldTask') }),
          )
        }
        if (!row.field?.trim()) {
          errors.push(
            t('import.errRequired', { field: t('import.fieldField') }),
          )
        }
        const max = Number(row.max)
        if (!row.max?.trim()) {
          errors.push(
            t('import.errRequired', { field: t('import.fieldMax') }),
          )
        } else if (!Number.isInteger(max) || max <= 0) {
          errors.push(t('import.errMaxInvalid'))
        }
        if (!row.period?.trim()) {
          errors.push(
            t('import.errRequired', { field: t('import.fieldPeriod') }),
          )
        } else if (!periodMap.has(row.period.trim().toLowerCase())) {
          errors.push(t('import.errPeriodNotFound'))
        }
        for (const name of splitLevels(row.levels ?? '')) {
          if (!levelMap.has(name.toLowerCase())) {
            errors.push(t('import.errLevelNotFound'))
          }
        }
      })

      for (const [key, indices] of groups) {
        if (existingTaskNames.has(key)) {
          for (const i of indices) errorsByRow[i].push(t('import.errDuplicateTask'))
        }
        const seenFields = new Set<string>()
        let total = 0
        for (const i of indices) {
          const fieldNameValue = (rows[i].field ?? '').trim().toLowerCase()
          if (fieldNameValue) {
            if (seenFields.has(fieldNameValue)) {
              errorsByRow[i].push(t('import.errDuplicateFieldInTask'))
            }
            seenFields.add(fieldNameValue)
          }
          const max = Number(rows[i].max)
          if (Number.isInteger(max) && max > 0) total += max
        }
        if (total !== 10) {
          for (const i of indices) {
            if (!errorsByRow[i].includes(t('import.errTaskTotal'))) {
              errorsByRow[i].push(t('import.errTaskTotal'))
            }
          }
        }
      }

      return rows.map((row, index) => ({
        values: {
          task: row.task?.trim() ?? '',
          description: row.description?.trim() ?? '',
          levels: splitLevels(row.levels ?? '').join(', '),
          period: row.period?.trim() ?? '',
          field: row.field?.trim() ?? '',
          max: row.max?.trim() ?? '',
        },
        errors: errorsByRow[index],
      }))
    },
    [periods, levels, tasks, t],
  )

  const handleImport = useCallback(
    async (rows: Record<string, string>[]) => {
      const periodMap = new Map(
        periods.map((p) => [p.name.trim().toLowerCase(), p.id]),
      )
      const levelMap = new Map(
        levels.map((l) => [l.name.trim().toLowerCase(), l.id]),
      )

      const groups = new Map<string, Record<string, string>[]>()
      for (const row of rows) {
        const key = row.task.trim().toLowerCase()
        const list = groups.get(key) ?? []
        list.push(row)
        groups.set(key, list)
      }

      let added = 0
      let failed = 0

      for (const group of groups.values()) {
        const first = group[0]
        const periodId = periodMap.get(first.period.trim().toLowerCase()) ?? ''
        const levelNames = splitLevels(first.levels ?? '')
        const levelIds = levelNames
          .map((name) => levelMap.get(name.toLowerCase()))
          .filter((id): id is string => Boolean(id))

        const taskFields: { fieldId: string; maxScore: number }[] = []
        let fieldFailed = false
        for (const row of group) {
          const maxScore = Number(row.max)
          const existing = useDataStore
            .getState()
            .fields.find(
              (f) =>
                f.name.trim().toLowerCase() ===
                row.field.trim().toLowerCase(),
            )
          let fieldId = existing?.id
          if (!fieldId) {
            const created = await addField({
              name: row.field.trim(),
              defaultMaxScore: maxScore,
            })
            if (created.ok) fieldId = created.data.id
          }
          if (!fieldId) {
            fieldFailed = true
            break
          }
          taskFields.push({ fieldId, maxScore })
        }

        if (fieldFailed) {
          failed += 1
          continue
        }

        const description =
          group.find((row) => row.description?.trim())?.description ?? ''

        const result = await addTask({
          name: first.task,
          description,
          type: levelIds.length > 0 ? 'level' : 'common',
          levelIds,
          periodId,
          status: 'inactive',
          fields: taskFields,
        })
        if (result.ok) added += 1
        else failed += 1
      }

      return { added, failed }
    },
    [periods, levels, addField, addTask],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.tasks')}
        description={t('pages.tasks')}
        actions={
          <>
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4" />
              {t('tasks.import')}
            </Button>
            <Button onClick={openAdd}>
              <Plus className="h-4 w-4" />
              {t('tasks.add')}
            </Button>
          </>
        }
        badge={
          <Badge tone="neutral">
            {t('tasks.count', { count: tasks.length })}
          </Badge>
        }
      />

      {notice && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm ${
            notice.tone === 'danger'
              ? 'border-danger/30 bg-danger/10 text-danger'
              : 'border-success/30 bg-success/10 text-success'
          }`}
        >
          <span>{t(notice.message)}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs font-medium underline"
          >
            {t('common.close')}
          </button>
        </div>
      )}

      <div className="grid gap-3 rounded-2xl border border-border bg-surface p-4 shadow-card sm:grid-cols-[1.6fr_1fr_1fr]">
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('tasks.name')}
            className="ps-9"
          />
        </div>
        <Select
          value={typeFilter}
          onChange={(e) =>
            setTypeFilter(e.target.value as 'all' | 'common' | 'level')
          }
          aria-label={t('tasks.type')}
        >
          <option value="all">{t('tasks.type')}</option>
          <option value="common">{t('tasks.typeCommon')}</option>
          <option value="level">{t('tasks.typeLevel')}</option>
        </Select>
        <Select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'all' | AccountStatus)
          }
          aria-label={t('tasks.status')}
        >
          <option value="all">{t('common.all')}</option>
          <option value="active">{t('common.active')}</option>
          <option value="inactive">{t('common.inactive')}</option>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={ClipboardList} title={t('tasks.empty')} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filtered.map((task) => {
            const total = totalOf(task)
            return (
              <div
                key={task.id}
                className="rounded-2xl border border-border bg-surface p-5 shadow-card"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-base font-semibold text-text">
                        {task.name}
                      </p>
                      <Badge tone={task.type === 'common' ? 'primary' : 'neutral'}>
                        {t(
                          task.type === 'common'
                            ? 'tasks.commonBadge'
                            : 'tasks.levelBadge',
                        )}
                      </Badge>
                      <Badge
                        tone={task.status === 'active' ? 'success' : 'neutral'}
                      >
                        {t(
                          task.status === 'active'
                            ? 'common.active'
                            : 'common.inactive',
                        )}
                      </Badge>
                    </div>
                    {task.description && (
                      <p className="mt-1 text-sm text-text-muted">
                        {task.description}
                      </p>
                    )}
                  </div>
                  <Badge tone={total === 10 ? 'success' : 'danger'}>
                    {total} / 10
                  </Badge>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-text-muted">
                  <span className="inline-flex items-center gap-1">
                    <CalendarRange className="h-3.5 w-3.5" />
                    {periodName(task.periodId)}
                  </span>
                  <span>·</span>
                  <span>
                    {task.type === 'common'
                      ? t('tasks.allLevels')
                      : task.levelIds.map(levelName).join(', ')}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {task.fields.map((field) => (
                    <Badge key={field.fieldId} tone="neutral">
                      {fieldName(field.fieldId)}: {field.maxScore}
                    </Badge>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openEdit(task)}
                  >
                    <Pencil className="h-4 w-4" />
                    {t('common.edit')}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => toggleStatus(task)}
                  >
                    <Power className="h-4 w-4" />
                    {t(
                      task.status === 'active'
                        ? 'tasks.deactivate'
                        : 'tasks.activate',
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="ms-auto text-danger"
                    onClick={() => setDeleteTarget(task)}
                  >
                    <Trash2 className="h-4 w-4" />
                    {t('common.delete')}
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <TaskFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        task={editing}
      />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={t('tasks.deleteTitle')}
        message={t('tasks.deleteMessage')}
        confirmLabel={t('common.delete')}
      />
      <ImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        titleKey="import.titleTasks"
        noteKey="import.noteTasks"
        fields={[
          {
            key: 'task',
            labelKey: 'import.fieldTask',
            required: true,
            aliases: ['task name', 'name', 'المهمة'],
          },
          {
            key: 'description',
            labelKey: 'import.fieldTaskDescription',
            aliases: ['description', 'الوصف'],
          },
          {
            key: 'levels',
            labelKey: 'import.fieldLevels',
            aliases: ['level', 'levels', 'المستويات'],
          },
          {
            key: 'period',
            labelKey: 'import.fieldPeriod',
            required: true,
            aliases: ['period', 'الفترة'],
          },
          {
            key: 'field',
            labelKey: 'import.fieldField',
            required: true,
            aliases: ['field name', 'الحقل'],
          },
          {
            key: 'max',
            labelKey: 'import.fieldMax',
            required: true,
            aliases: ['max score', 'maximum', 'max', 'الدرجة القصوى'],
          },
        ]}
        validate={validateImport}
        onConfirm={handleImport}
      />
    </div>
  )
}
