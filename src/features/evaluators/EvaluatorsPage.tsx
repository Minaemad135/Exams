import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Eye,
  KeyRound,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  UserCheck,
  UserCog,
  UserX,
} from 'lucide-react'
import type { AccountStatus, Evaluator } from '@/types'
import { useDataStore } from '@/store/dataStore'
import { getAccessibleStudents } from '@/lib/permissions'
import { RESERVED_USERNAME } from '@/lib/students'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import {
  ImportDialog,
  type ImportValidationRow,
} from '@/components/import/ImportDialog'
import { EvaluatorFormModal } from './EvaluatorFormModal'
import { EvaluatorPasswordModal } from './EvaluatorPasswordModal'
import { EvaluatorAssignedModal } from './EvaluatorAssignedModal'

type Notice = { tone: 'success' | 'danger'; message: string }

export function EvaluatorsPage() {
  const { t } = useTranslation()
  const evaluators = useDataStore((s) => s.evaluators)
  const students = useDataStore((s) => s.students)
  const assignments = useDataStore((s) => s.assignments)
  const addEvaluator = useDataStore((s) => s.addEvaluator)
  const setEvaluatorStatus = useDataStore((s) => s.setEvaluatorStatus)
  const deleteEvaluator = useDataStore((s) => s.deleteEvaluator)

  const [search, setSearch] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Evaluator | null>(null)
  const [passwordTarget, setPasswordTarget] = useState<Evaluator | null>(null)
  const [assignedTarget, setAssignedTarget] = useState<Evaluator | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Evaluator | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return evaluators.filter(
      (e) =>
        !term ||
        e.fullName.toLowerCase().includes(term) ||
        e.username.toLowerCase().includes(term),
    )
  }, [evaluators, search])

  const accessMode = (evaluatorId: string) => {
    const assignment = assignments.find((a) => a.evaluatorId === evaluatorId)
    if (!assignment) return 'evaluators.notAssigned'
    return assignment.mode === 'all'
      ? 'evaluators.accessAll'
      : 'evaluators.accessAssigned'
  }

  const assignedCount = (evaluatorId: string) =>
    getAccessibleStudents(evaluatorId, students, assignments).length

  const openAdd = () => {
    setEditing(null)
    setFormOpen(true)
  }
  const openEdit = (evaluator: Evaluator) => {
    setEditing(evaluator)
    setFormOpen(true)
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    const result = await deleteEvaluator(deleteTarget.id)
    if (!result.ok) {
      setNotice({ tone: 'danger', message: `errors.${result.error}` })
    }
  }

  const handleStatus = async (evaluator: Evaluator) => {
    setNotice(null)
    const result = await setEvaluatorStatus(
      evaluator.id,
      evaluator.status === 'active' ? 'inactive' : 'active',
    )
    if (!result.ok) {
      setNotice({ tone: 'danger', message: `errors.${result.error}` })
    }
  }

  const validateImport = useCallback(
    (rows: Record<string, string>[]): ImportValidationRow[] => {
      const seenUsernames = new Set([
        RESERVED_USERNAME,
        ...evaluators.map((e) => e.username.toLowerCase()),
      ])
      return rows.map((row) => {
        const errors: string[] = []
        const fullName = row.fullName?.trim() ?? ''
        const username = row.username?.trim() ?? ''
        const statusRaw = (row.status?.trim() ?? '').toLowerCase()

        if (!fullName) {
          errors.push(
            t('import.errRequired', { field: t('import.fieldFullName') }),
          )
        }
        if (!username) {
          errors.push(
            t('import.errRequired', { field: t('import.fieldUsername') }),
          )
        } else if (seenUsernames.has(username.toLowerCase())) {
          errors.push(t('import.errDuplicateUsername'))
        } else {
          seenUsernames.add(username.toLowerCase())
        }

        let status: AccountStatus = 'active'
        if (statusRaw) {
          if (statusRaw === 'active' || statusRaw === 'نشط') {
            status = 'active'
          } else if (statusRaw === 'inactive' || statusRaw === 'غير نشط') {
            status = 'inactive'
          } else {
            errors.push(t('import.errInvalidStatus'))
          }
        }

        return {
          values: {
            fullName,
            username,
            password: row.password?.trim() ?? '',
            status,
          },
          errors,
        }
      })
    },
    [evaluators, t],
  )

  const handleImport = useCallback(
    async (rows: Record<string, string>[]) => {
      let added = 0
      let failed = 0
      for (const row of rows) {
        const result = await addEvaluator(
          {
            fullName: row.fullName,
            username: row.username,
            status: (row.status as AccountStatus) || 'active',
          },
          row.password || 'eval123',
        )
        if (result.ok) added += 1
        else failed += 1
      }
      return { added, failed }
    },
    [addEvaluator],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.evaluators')}
        description={t('pages.evaluators')}
        actions={
          <>
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4" />
              {t('evaluators.import')}
            </Button>
            <Button onClick={openAdd}>
              <Plus className="h-4 w-4" />
              {t('evaluators.add')}
            </Button>
          </>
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

      <div className="rounded-2xl border border-border bg-surface p-4 shadow-card">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('evaluators.searchPlaceholder')}
            className="ps-9"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={UserCog} title={t('evaluators.empty')} />
      ) : (
        <div className="scrollbar-thin overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="bg-muted/40 text-text-muted">
              <tr>
                <th className="px-4 py-3 text-start font-medium">
                  {t('evaluators.colName')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('evaluators.colUsername')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('evaluators.colStatus')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('evaluators.colAccess')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('evaluators.colAssigned')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('evaluators.colActions')}
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((evaluator) => (
                <tr key={evaluator.id} className="border-t border-border">
                  <td className="px-4 py-3 font-medium text-text">
                    {evaluator.fullName}
                  </td>
                  <td className="px-4 py-3 text-text-muted">
                    {evaluator.username}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      tone={
                        evaluator.status === 'active' ? 'success' : 'neutral'
                      }
                    >
                      {t(
                        evaluator.status === 'active'
                          ? 'common.active'
                          : 'common.inactive',
                      )}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone="primary">{t(accessMode(evaluator.id))}</Badge>
                  </td>
                  <td className="px-4 py-3 text-text-muted">
                    {assignedCount(evaluator.id)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setAssignedTarget(evaluator)}
                        aria-label={t('evaluators.viewAssigned')}
                        title={t('evaluators.viewAssigned')}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-muted/60 hover:text-text"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(evaluator)}
                        aria-label={t('common.edit')}
                        title={t('common.edit')}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-muted/60 hover:text-text"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPasswordTarget(evaluator)}
                        aria-label={t('evaluators.resetPassword')}
                        title={t('evaluators.resetPassword')}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-muted/60 hover:text-text"
                      >
                        <KeyRound className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatus(evaluator)}
                        aria-label={t(
                          evaluator.status === 'active'
                            ? 'common.inactive'
                            : 'common.active',
                        )}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-muted/60 hover:text-text"
                      >
                        {evaluator.status === 'active' ? (
                          <UserX className="h-4 w-4" />
                        ) : (
                          <UserCheck className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(evaluator)}
                        aria-label={t('common.delete')}
                        title={t('common.delete')}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-danger/10 hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <EvaluatorFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        evaluator={editing}
      />
      <EvaluatorPasswordModal
        open={Boolean(passwordTarget)}
        onClose={() => setPasswordTarget(null)}
        evaluator={passwordTarget}
        onDone={() =>
          setNotice({ tone: 'success', message: 'evaluators.resetDone' })
        }
      />
      <EvaluatorAssignedModal
        open={Boolean(assignedTarget)}
        onClose={() => setAssignedTarget(null)}
        evaluator={assignedTarget}
      />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={t('evaluators.deleteTitle')}
        message={t('evaluators.deleteMessage')}
        confirmLabel={t('common.delete')}
      />
      <ImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        titleKey="import.titleEvaluators"
        fields={[
          {
            key: 'fullName',
            labelKey: 'import.fieldFullName',
            required: true,
            aliases: ['name', 'full name', 'الاسم'],
          },
          {
            key: 'username',
            labelKey: 'import.fieldUsername',
            required: true,
            aliases: ['user', 'اسم المستخدم'],
          },
          {
            key: 'password',
            labelKey: 'import.fieldPassword',
            aliases: ['pass', 'كلمة المرور'],
          },
          {
            key: 'status',
            labelKey: 'import.fieldStatus',
            aliases: ['الحالة'],
          },
        ]}
        validate={validateImport}
        onConfirm={handleImport}
      />
    </div>
  )
}
