import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import type { AccountStatus, Task, TaskFieldConfig, TaskType } from '@/types'
import { useDataStore } from '@/store/dataStore'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { Field } from '@/components/ui/Field'
import { Badge } from '@/components/ui/Badge'
import { SegmentedControl } from '@/components/ui/SegmentedControl'

interface TaskFormModalProps {
  open: boolean
  onClose: () => void
  task?: Task | null
}

export function TaskFormModal({ open, onClose, task }: TaskFormModalProps) {
  const { t } = useTranslation()
  const fields = useDataStore((s) => s.fields)
  const levels = useDataStore((s) => s.levels)
  const periods = useDataStore((s) => s.periods)
  const addTask = useDataStore((s) => s.addTask)
  const updateTask = useDataStore((s) => s.updateTask)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [type, setType] = useState<TaskType>('common')
  const [levelIds, setLevelIds] = useState<string[]>([])
  const [periodId, setPeriodId] = useState('')
  const [status, setStatus] = useState<AccountStatus>('inactive')
  const [rows, setRows] = useState<TaskFieldConfig[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    const defaultPeriod =
      periods.find((p) => p.status === 'active')?.id ?? periods[0]?.id ?? ''
    setName(task?.name ?? '')
    setDescription(task?.description ?? '')
    setType(task?.type ?? 'common')
    setLevelIds(task?.levelIds ?? [])
    setPeriodId(task?.periodId ?? defaultPeriod)
    setStatus(task?.status ?? 'inactive')
    setRows(task?.fields.map((f) => ({ ...f })) ?? [])
    setError(null)
    setBusy(false)
  }, [open, task, periods])

  const total = useMemo(
    () => rows.reduce((sum, row) => sum + (Number(row.maxScore) || 0), 0),
    [rows],
  )

  const availableForRow = (index: number) => {
    const usedByOthers = new Set(
      rows.filter((_, i) => i !== index).map((r) => r.fieldId),
    )
    return fields.filter((f) => !usedByOthers.has(f.id))
  }

  const addRow = () => {
    const used = new Set(rows.map((r) => r.fieldId))
    const next = fields.find((f) => !used.has(f.id))
    if (!next) return
    setRows((prev) => [
      ...prev,
      { fieldId: next.id, maxScore: next.defaultMaxScore },
    ])
  }

  const updateRowField = (index: number, fieldId: string) => {
    const field = fields.find((f) => f.id === fieldId)
    setRows((prev) =>
      prev.map((row, i) =>
        i === index
          ? { fieldId, maxScore: field?.defaultMaxScore ?? row.maxScore }
          : row,
      ),
    )
  }

  const updateRowMax = (index: number, value: string) => {
    setRows((prev) =>
      prev.map((row, i) =>
        i === index ? { ...row, maxScore: Number(value) } : row,
      ),
    )
  }

  const removeRow = (index: number) => {
    setRows((prev) => prev.filter((_, i) => i !== index))
  }

  const toggleLevel = (id: string) => {
    setLevelIds((prev) =>
      prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id],
    )
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setError(null)
    setBusy(true)
    try {
      const input = {
        name,
        description,
        type,
        levelIds,
        periodId,
        status,
        fields: rows.map((r) => ({
          fieldId: r.fieldId,
          maxScore: Number(r.maxScore),
        })),
      }
      const result = task
        ? await updateTask(task.id, input)
        : await addTask(input)
      if (result.ok) {
        onClose()
      } else {
        setError(`errors.${result.error}`)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t(task ? 'tasks.editTitle' : 'tasks.addTitle')}
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="task-form" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {t('common.save')}
          </Button>
        </>
      }
    >
      <form id="task-form" onSubmit={handleSubmit} className="space-y-5">
        <Field label={t('tasks.name')} htmlFor="task-name">
          <Input
            id="task-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('tasks.namePlaceholder')}
            required
          />
        </Field>

        <Field label={t('tasks.description')} htmlFor="task-description">
          <Textarea
            id="task-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t('tasks.descriptionPlaceholder')}
          />
        </Field>

        <div className="space-y-2">
          <p className="text-sm font-medium text-text">{t('tasks.type')}</p>
          <SegmentedControl<TaskType>
            options={[
              { value: 'common', label: t('tasks.typeCommon') },
              { value: 'level', label: t('tasks.typeLevel') },
            ]}
            value={type}
            onChange={setType}
          />
        </div>

        {type === 'level' && (
          <div className="space-y-2">
            <p className="text-sm font-medium text-text">{t('tasks.levels')}</p>
            <p className="text-xs text-text-muted">{t('tasks.levelsHint')}</p>
            <div className="flex flex-wrap gap-2">
              {levels.map((level) => {
                const selected = levelIds.includes(level.id)
                return (
                  <button
                    key={level.id}
                    type="button"
                    onClick={() => toggleLevel(level.id)}
                    className={`rounded-xl border px-3 py-1.5 text-sm transition-colors ${
                      selected
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border text-text-muted hover:bg-muted/50'
                    }`}
                  >
                    {level.name}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('tasks.period')} htmlFor="task-period">
            <Select
              id="task-period"
              value={periodId}
              onChange={(e) => setPeriodId(e.target.value)}
              required
            >
              {periods.length === 0 && (
                <option value="">{t('tasks.noPeriods')}</option>
              )}
              {periods.map((period) => (
                <option key={period.id} value={period.id}>
                  {period.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('tasks.status')} htmlFor="task-status">
            <Select
              id="task-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as AccountStatus)}
            >
              <option value="active">{t('common.active')}</option>
              <option value="inactive">{t('common.inactive')}</option>
            </Select>
          </Field>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-text">{t('tasks.fields')}</p>
            <Badge tone={total === 10 ? 'success' : 'warning'}>
              {t('tasks.total')}: {total}
            </Badge>
          </div>
          <p className="text-xs text-text-muted">{t('tasks.fieldsHint')}</p>

          <div className="space-y-2">
            {rows.length === 0 && (
              <p className="rounded-xl border border-dashed border-border px-3 py-4 text-center text-sm text-text-muted">
                {t('tasks.noFields')}
              </p>
            )}
            {rows.map((row, index) => {
              const field = fields.find((f) => f.id === row.fieldId)
              return (
                <div
                  key={index}
                  className="flex flex-wrap items-end gap-2 rounded-xl border border-border p-2.5"
                >
                  <div className="min-w-[160px] flex-1">
                    <label className="mb-1 block text-xs text-text-muted">
                      {t('tasks.field')}
                    </label>
                    <Select
                      value={row.fieldId}
                      onChange={(e) => updateRowField(index, e.target.value)}
                    >
                      {availableForRow(index).map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="w-24">
                    <label className="mb-1 block text-xs text-text-muted">
                      {t('tasks.maxScore')}
                    </label>
                    <Input
                      type="number"
                      min={1}
                      max={10}
                      step={1}
                      value={row.maxScore}
                      onChange={(e) => updateRowMax(index, e.target.value)}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-danger"
                    onClick={() => removeRow(index)}
                    aria-label={t('tasks.remove')}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                  {field && (
                    <p className="w-full text-xs text-text-muted">
                      {t('tasks.defaultMax', {
                        max: field.defaultMaxScore,
                      })}
                    </p>
                  )}
                </div>
              )
            })}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addRow}
            disabled={rows.length >= fields.length}
          >
            <Plus className="h-4 w-4" />
            {t('tasks.addField')}
          </Button>

          <p
            className={`text-xs ${
              total === 10 ? 'text-success' : 'text-warning'
            }`}
          >
            {total === 10 ? t('tasks.totalOk') : t('tasks.totalInvalid')}
          </p>
        </div>

        {error && (
          <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {t(error)}
          </p>
        )}
      </form>
    </Modal>
  )
}
