import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Layers, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import type { StudentLevel } from '@/types'
import { useDataStore } from '@/store/dataStore'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Field } from '@/components/ui/Field'
import { Badge } from '@/components/ui/Badge'
import { Modal } from '@/components/ui/Modal'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'

export function LevelsPage() {
  const { t } = useTranslation()
  const levels = useDataStore((s) => s.levels)
  const students = useDataStore((s) => s.students)
  const addLevel = useDataStore((s) => s.addLevel)
  const updateLevel = useDataStore((s) => s.updateLevel)
  const deleteLevel = useDataStore((s) => s.deleteLevel)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<StudentLevel | null>(null)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<StudentLevel | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!formOpen) return
    setName(editing?.name ?? '')
    setError(null)
    setBusy(false)
  }, [formOpen, editing])

  const countFor = (levelId: string) =>
    students.filter((s) => s.levelId === levelId).length

  const openAdd = () => {
    setEditing(null)
    setFormOpen(true)
  }
  const openEdit = (level: StudentLevel) => {
    setEditing(level)
    setFormOpen(true)
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setError(null)
    setBusy(true)
    try {
      const result = editing
        ? await updateLevel(editing.id, name)
        : await addLevel(name)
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
    const result = await deleteLevel(deleteTarget.id)
    if (!result.ok) {
      setNotice(`errors.${result.error}`)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.studentLevels')}
        description={t('pages.studentLevels')}
        actions={
          <Button onClick={openAdd}>
            <Plus className="h-4 w-4" />
            {t('levels.add')}
          </Button>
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

      {levels.length === 0 ? (
        <EmptyState icon={Layers} title={t('levels.empty')} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {levels.map((level) => (
            <div
              key={level.id}
              className="rounded-2xl border border-border bg-surface p-5 shadow-card"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Layers className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-text">
                      {level.name}
                    </p>
                    <p className="text-xs text-text-muted">
                      {t('levels.studentsCount', { count: countFor(level.id) })}
                    </p>
                  </div>
                </div>
                <Badge tone="neutral">{countFor(level.id)}</Badge>
              </div>
              <div className="mt-4 flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openEdit(level)}
                >
                  <Pencil className="h-4 w-4" />
                  {t('common.edit')}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="ms-auto text-danger"
                  onClick={() => setDeleteTarget(level)}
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
        title={t(editing ? 'levels.editTitle' : 'levels.addTitle')}
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="level-form" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {t('common.save')}
            </Button>
          </>
        }
      >
        <form id="level-form" onSubmit={handleSubmit} className="space-y-4">
          <Field label={t('levels.name')} htmlFor="level-name">
            <Input
              id="level-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('levels.namePlaceholder')}
              required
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
        title={t('levels.deleteTitle')}
        message={t('levels.deleteMessage')}
        confirmLabel={t('common.delete')}
      />
    </div>
  )
}
