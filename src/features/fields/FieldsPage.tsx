import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ListChecks, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import type { EvaluationField } from '@/types'
import { useDataStore } from '@/store/dataStore'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { Field } from '@/components/ui/Field'
import { Badge } from '@/components/ui/Badge'
import { Modal } from '@/components/ui/Modal'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'

export function FieldsPage() {
  const { t } = useTranslation()
  const fields = useDataStore((s) => s.fields)
  const tasks = useDataStore((s) => s.tasks)
  const addField = useDataStore((s) => s.addField)
  const updateField = useDataStore((s) => s.updateField)
  const deleteField = useDataStore((s) => s.deleteField)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<EvaluationField | null>(null)
  const [name, setName] = useState('')
  const [defaultMax, setDefaultMax] = useState('5')
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<EvaluationField | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!formOpen) return
    setName(editing?.name ?? '')
    setDefaultMax(String(editing?.defaultMaxScore ?? 5))
    setDescription(editing?.description ?? '')
    setError(null)
    setBusy(false)
  }, [formOpen, editing])

  const usedIn = (fieldId: string) =>
    tasks.filter((task) => task.fields.some((f) => f.fieldId === fieldId)).length

  const openAdd = () => {
    setEditing(null)
    setFormOpen(true)
  }
  const openEdit = (field: EvaluationField) => {
    setEditing(field)
    setFormOpen(true)
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setError(null)
    setBusy(true)
    try {
      const input = {
        name,
        defaultMaxScore: Number(defaultMax),
        description,
      }
      const result = editing
        ? await updateField(editing.id, input)
        : await addField(input)
      if (result.ok) {
        setFormOpen(false)
      } else {
        setError(`errors.${result.error}`)
      }
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    const result = await deleteField(deleteTarget.id)
    if (!result.ok) setNotice(`errors.${result.error}`)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.evaluationFields')}
        description={t('pages.evaluationFields')}
        actions={
          <Button onClick={openAdd}>
            <Plus className="h-4 w-4" />
            {t('fields.add')}
          </Button>
        }
        badge={
          <Badge tone="neutral">
            {t('fields.count', { count: fields.length })}
          </Badge>
        }
      />

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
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

      {fields.length === 0 ? (
        <EmptyState icon={ListChecks} title={t('fields.empty')} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {fields.map((field) => (
            <div
              key={field.id}
              className="rounded-2xl border border-border bg-surface p-5 shadow-card"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <ListChecks className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-text">
                      {field.name}
                    </p>
                    <p className="text-xs text-text-muted">
                      {t('fields.usedIn', { count: usedIn(field.id) })}
                    </p>
                  </div>
                </div>
                <Badge tone="primary">{field.defaultMaxScore}</Badge>
              </div>
              {field.description && (
                <p className="mt-3 text-sm text-text-muted">
                  {field.description}
                </p>
              )}
              <p className="mt-3 text-xs text-text-muted">
                {t('fields.reusable')}
              </p>
              <div className="mt-4 flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openEdit(field)}
                >
                  <Pencil className="h-4 w-4" />
                  {t('common.edit')}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="ms-auto text-danger"
                  onClick={() => setDeleteTarget(field)}
                >
                  <Trash2 className="h-4 w-4" />
                  {t('common.delete')}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={t(editing ? 'fields.editTitle' : 'fields.addTitle')}
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="field-form" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {t('common.save')}
            </Button>
          </>
        }
      >
        <form id="field-form" onSubmit={handleSubmit} className="space-y-4">
          <Field label={t('fields.name')} htmlFor="field-name">
            <Input
              id="field-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('fields.namePlaceholder')}
              required
            />
          </Field>
          <Field
            label={t('fields.defaultMax')}
            htmlFor="field-max"
            hint={t('fields.defaultMaxHint')}
          >
            <Input
              id="field-max"
              type="number"
              min={1}
              max={10}
              step={1}
              value={defaultMax}
              onChange={(e) => setDefaultMax(e.target.value)}
              required
            />
          </Field>
          <Field label={t('fields.description')} htmlFor="field-description">
            <Textarea
              id="field-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('fields.descriptionPlaceholder')}
            />
          </Field>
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
        title={t('fields.deleteTitle')}
        message={t('fields.deleteMessage')}
        confirmLabel={t('common.delete')}
      />
    </div>
  )
}
