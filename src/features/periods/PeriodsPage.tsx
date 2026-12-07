import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CalendarRange,
  CheckCircle2,
  Copy,
  Loader2,
  Lock,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react'
import type { EvaluationPeriod } from '@/types'
import { useDataStore } from '@/store/dataStore'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Field } from '@/components/ui/Field'
import { Badge } from '@/components/ui/Badge'
import { Modal } from '@/components/ui/Modal'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'

type Notice = { tone: 'success' | 'danger'; message: string }

export function PeriodsPage() {
  const { t, i18n } = useTranslation()
  const periods = useDataStore((s) => s.periods)
  const tasks = useDataStore((s) => s.tasks)
  const evaluations = useDataStore((s) => s.evaluations)
  const addPeriod = useDataStore((s) => s.addPeriod)
  const updatePeriod = useDataStore((s) => s.updatePeriod)
  const deletePeriod = useDataStore((s) => s.deletePeriod)
  const activatePeriod = useDataStore((s) => s.activatePeriod)
  const closePeriod = useDataStore((s) => s.closePeriod)
  const duplicatePeriod = useDataStore((s) => s.duplicatePeriod)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<EvaluationPeriod | null>(null)
  const [name, setName] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<EvaluationPeriod | null>(
    null,
  )
  const [notice, setNotice] = useState<Notice | null>(null)

  useEffect(() => {
    if (!formOpen) return
    setName(editing?.name ?? '')
    setStartDate(editing?.startDate ?? '')
    setEndDate(editing?.endDate ?? '')
    setError(null)
    setBusy(false)
  }, [formOpen, editing])

  const hasActive = periods.some((period) => period.status === 'active')
  const sorted = [...periods].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  )

  const taskCount = (id: string) =>
    tasks.filter((task) => task.periodId === id).length
  const recordCount = (id: string) =>
    evaluations.filter((record) => record.periodId === id).length

  const formatDate = (value?: string) => {
    if (!value) return t('periods.noDate')
    return new Date(`${value}T00:00:00`).toLocaleDateString(i18n.language)
  }

  const openAdd = () => {
    setEditing(null)
    setFormOpen(true)
  }
  const openEdit = (period: EvaluationPeriod) => {
    setEditing(period)
    setFormOpen(true)
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setError(null)
    setBusy(true)
    try {
      const input = { name, startDate, endDate }
      const result = editing
        ? await updatePeriod(editing.id, input)
        : await addPeriod(input)
      if (result.ok) {
        setFormOpen(false)
        setNotice({
          tone: 'success',
          message: editing ? 'periods.updateSuccess' : 'periods.createSuccess',
        })
      } else {
        setError(`errors.${result.error}`)
      }
    } finally {
      setBusy(false)
    }
  }

  const handleActivate = async (period: EvaluationPeriod) => {
    const result = await activatePeriod(period.id)
    setNotice(
      result.ok
        ? { tone: 'success', message: 'periods.activateSuccess' }
        : { tone: 'danger', message: `errors.${result.error}` },
    )
  }

  const handleClose = async (period: EvaluationPeriod) => {
    const result = await closePeriod(period.id)
    setNotice(
      result.ok
        ? { tone: 'success', message: 'periods.closeSuccess' }
        : { tone: 'danger', message: `errors.${result.error}` },
    )
  }

  const handleDuplicate = async (period: EvaluationPeriod) => {
    const result = await duplicatePeriod(period.id)
    setNotice(
      result.ok
        ? { tone: 'success', message: 'periods.duplicateSuccess' }
        : { tone: 'danger', message: `errors.${result.error}` },
    )
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    const result = await deletePeriod(deleteTarget.id)
    setNotice(
      result.ok
        ? { tone: 'success', message: 'periods.deleteSuccess' }
        : { tone: 'danger', message: `errors.${result.error}` },
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.evaluationPeriods')}
        description={t('pages.evaluationPeriods')}
        actions={
          <Button onClick={openAdd}>
            <Plus className="h-4 w-4" />
            {t('periods.add')}
          </Button>
        }
      />

      <div className="rounded-2xl border border-border bg-muted/30 p-4 text-sm text-text-muted">
        {t('periods.rulesHint')}
      </div>

      {!hasActive && sorted.length > 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-warning">
          <Lock className="h-4 w-4" />
          {t('periods.noActive')}
        </div>
      )}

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

      {sorted.length === 0 ? (
        <EmptyState icon={CalendarRange} title={t('periods.empty')} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {sorted.map((period) => {
            const active = period.status === 'active'
            return (
              <div
                key={period.id}
                className="rounded-2xl border border-border bg-surface p-5 shadow-card"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <CalendarRange className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-text">
                        {period.name}
                      </p>
                      <p className="text-xs text-text-muted">
                        {formatDate(period.startDate)} —{' '}
                        {formatDate(period.endDate)}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={active ? 'success' : 'neutral'}>
                      {t(active ? 'periods.active' : 'periods.closed')}
                    </Badge>
                    <Badge tone={period.published ? 'primary' : 'warning'}>
                      {t(
                        period.published
                          ? 'periods.published'
                          : 'periods.unpublished',
                      )}
                    </Badge>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl border border-border bg-muted/30 px-3 py-2">
                    <p className="text-text-muted">{t('periods.taskCount')}</p>
                    <p className="mt-0.5 text-sm font-semibold text-text">
                      {taskCount(period.id)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-muted/30 px-3 py-2">
                    <p className="text-text-muted">{t('periods.recordCount')}</p>
                    <p className="mt-0.5 text-sm font-semibold text-text">
                      {recordCount(period.id)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {active ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleClose(period)}
                    >
                      <Lock className="h-4 w-4" />
                      {t('periods.close')}
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleActivate(period)}
                    >
                      <Play className="h-4 w-4" />
                      {t('periods.reopen')}
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openEdit(period)}
                  >
                    <Pencil className="h-4 w-4" />
                    {t('common.edit')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDuplicate(period)}
                  >
                    <Copy className="h-4 w-4" />
                    {t('periods.duplicate')}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="ms-auto text-danger"
                    onClick={() => setDeleteTarget(period)}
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

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={t(editing ? 'periods.editTitle' : 'periods.addTitle')}
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="period-form" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {t('common.save')}
            </Button>
          </>
        }
      >
        <form id="period-form" onSubmit={handleSubmit} className="space-y-4">
          <Field label={t('periods.name')} htmlFor="period-name">
            <Input
              id="period-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t('periods.namePlaceholder')}
              required
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('periods.startDate')} htmlFor="period-start">
              <Input
                id="period-start"
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
              />
            </Field>
            <Field label={t('periods.endDate')} htmlFor="period-end">
              <Input
                id="period-end"
                type="date"
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
              />
            </Field>
          </div>
          <p className="text-xs text-text-muted">{t('periods.formHint')}</p>
          {error && (
            <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
              {t(error)}
            </p>
          )}
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={t('periods.deleteTitle')}
        message={t('periods.deleteMessage')}
        confirmLabel={t('common.delete')}
      />
    </div>
  )
}
