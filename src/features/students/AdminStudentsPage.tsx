import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Eye,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Upload,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react'
import type { AccountStatus, Student } from '@/types'
import { useDataStore } from '@/store/dataStore'
import { getStudentEvalSummary } from '@/lib/evaluation'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Badge } from '@/components/ui/Badge'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { EmptyState } from '@/components/ui/EmptyState'
import {
  ImportDialog,
  type ImportValidationRow,
} from '@/components/import/ImportDialog'
import { StudentFormModal } from './StudentFormModal'
import { StudentProfileModal } from './StudentProfileModal'

type ViewMode = 'cards' | 'table'
type EvalFilter = 'all' | 'completed' | 'not-completed'
type SortKey = 'nameAsc' | 'nameDesc' | 'scoreHigh' | 'scoreLow'

export function AdminStudentsPage() {
  const { t } = useTranslation()
  const levels = useDataStore((s) => s.levels)
  const students = useDataStore((s) => s.students)
  const evaluations = useDataStore((s) => s.evaluations)
  const addStudent = useDataStore((s) => s.addStudent)
  const setStudentStatus = useDataStore((s) => s.setStudentStatus)

  const [search, setSearch] = useState('')
  const [levelFilter, setLevelFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | AccountStatus>('all')
  const [evalFilter, setEvalFilter] = useState<EvalFilter>('all')
  const [sort, setSort] = useState<SortKey>('nameAsc')
  const [view, setView] = useState<ViewMode>('cards')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Student | null>(null)
  const [profileStudent, setProfileStudent] = useState<Student | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const handleStatus = async (student: Student) => {
    setNotice(null)
    const result = await setStudentStatus(
      student.id,
      student.status === 'active' ? 'inactive' : 'active',
    )
    if (!result.ok) setNotice(`errors.${result.error}`)
  }

  const levelName = useCallback(
    (id: string) => levels.find((l) => l.id === id)?.name ?? '—',
    [levels],
  )

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    const list = students
      .map((student) => ({
        student,
        summary: getStudentEvalSummary(student.id, evaluations),
      }))
      .filter(({ student, summary }) => {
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
        if (statusFilter !== 'all' && student.status !== statusFilter) {
          return false
        }
        if (evalFilter !== 'all' && summary.status !== evalFilter) {
          return false
        }
        return true
      })

    list.sort((a, b) => {
      switch (sort) {
        case 'nameDesc':
          return b.student.fullName.localeCompare(a.student.fullName, 'ar')
        case 'scoreHigh':
          return (b.summary.score ?? -1) - (a.summary.score ?? -1)
        case 'scoreLow':
          return (a.summary.score ?? Infinity) - (b.summary.score ?? Infinity)
        default:
          return a.student.fullName.localeCompare(b.student.fullName, 'ar')
      }
    })
    return list
  }, [students, evaluations, search, levelFilter, statusFilter, evalFilter, sort])

  const openAdd = () => {
    setEditing(null)
    setFormOpen(true)
  }
  const openEdit = (student: Student) => {
    setEditing(student)
    setProfileStudent(null)
    setFormOpen(true)
  }

  const validateImport = useCallback(
    (rows: Record<string, string>[]): ImportValidationRow[] => {
      const levelMap = new Map(
        levels.map((l) => [l.name.trim().toLowerCase(), l.id]),
      )
      const seenIds = new Set(students.map((s) => s.studentId.toLowerCase()))
      const seenUsernames = new Set(
        students.map((s) => s.username.toLowerCase()),
      )

      return rows.map((row) => {
        const errors: string[] = []
        const fullName = row.fullName?.trim() ?? ''
        const studentId = row.studentId?.trim() ?? ''
        const username = row.username?.trim() ?? ''
        const levelNameValue = row.level?.trim() ?? ''
        const statusRaw = (row.status?.trim() ?? '').toLowerCase()

        if (!fullName) {
          errors.push(
            t('import.errRequired', {
              field: t('import.fieldFullName'),
            }),
          )
        }
        if (!studentId) {
          errors.push(
            t('import.errRequired', { field: t('import.fieldStudentId') }),
          )
        } else if (seenIds.has(studentId.toLowerCase())) {
          errors.push(t('import.errDuplicateStudentId'))
        }

        if (!levelNameValue) {
          errors.push(
            t('import.errRequired', { field: t('import.fieldLevel') }),
          )
        } else if (!levelMap.has(levelNameValue.toLowerCase())) {
          errors.push(t('import.errLevelNotFound'))
        }

        if (username) {
          if (seenUsernames.has(username.toLowerCase())) {
            errors.push(t('import.errDuplicateUsername'))
          }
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

        if (studentId) seenIds.add(studentId.toLowerCase())

        return {
          values: {
            fullName,
            studentId,
            username,
            level: levelNameValue,
            status,
          },
          errors,
        }
      })
    },
    [levels, students, t],
  )

  const handleImport = useCallback(
    async (rows: Record<string, string>[]) => {
      const levelMap = new Map(
        levels.map((l) => [l.name.trim().toLowerCase(), l.id]),
      )
      let added = 0
      let failed = 0
      for (const row of rows) {
        const levelId = levelMap.get(row.level.trim().toLowerCase()) ?? ''
        const result = await addStudent({
          fullName: row.fullName,
          studentId: row.studentId,
          username: row.username,
          levelId,
          status: (row.status as AccountStatus) || 'active',
        })
        if (result.ok) added += 1
        else failed += 1
      }
      return { added, failed }
    },
    [levels, addStudent],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.students')}
        description={t('pages.students')}
        actions={
          <>
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4" />
              {t('students.import')}
            </Button>
            <Button onClick={openAdd}>
              <Plus className="h-4 w-4" />
              {t('students.add')}
            </Button>
          </>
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

      <div className="space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-card">
        <div className="grid gap-3 lg:grid-cols-[1.6fr_repeat(3,1fr)_1fr_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('students.searchPlaceholder')}
              className="ps-9"
            />
          </div>
          <Select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            aria-label={t('students.filterLevel')}
          >
            <option value="all">{t('students.filterLevel')}</option>
            {levels.map((level) => (
              <option key={level.id} value={level.id}>
                {level.name}
              </option>
            ))}
          </Select>
          <Select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | AccountStatus)
            }
            aria-label={t('students.filterStatus')}
          >
            <option value="all">{t('students.filterStatus')}</option>
            <option value="active">{t('common.active')}</option>
            <option value="inactive">{t('common.inactive')}</option>
          </Select>
          <Select
            value={evalFilter}
            onChange={(e) => setEvalFilter(e.target.value as EvalFilter)}
            aria-label={t('students.filterEvaluation')}
          >
            <option value="all">{t('students.filterEvaluation')}</option>
            <option value="completed">{t('evalStatus.completed')}</option>
            <option value="not-completed">
              {t('evalStatus.notCompleted')}
            </option>
          </Select>
          <Select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            aria-label={t('students.sort')}
          >
            <option value="nameAsc">{t('sort.nameAsc')}</option>
            <option value="nameDesc">{t('sort.nameDesc')}</option>
            <option value="scoreHigh">{t('sort.scoreHigh')}</option>
            <option value="scoreLow">{t('sort.scoreLow')}</option>
          </Select>
          <SegmentedControl<ViewMode>
            options={[
              { value: 'cards', label: '', icon: LayoutGrid },
              { value: 'table', label: '', icon: List },
            ]}
            value={view}
            onChange={setView}
            ariaLabel={t('students.viewCards')}
            className="w-[88px]"
          />
        </div>
        <p className="text-xs text-text-muted">
          {t('students.count', { count: filtered.length })}
        </p>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Users} title={t('students.empty')} />
      ) : view === 'cards' ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map(({ student, summary }) => (
            <div
              key={student.id}
              className="rounded-2xl border border-border bg-surface p-5 shadow-card"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold text-text">
                    {student.fullName}
                  </p>
                  <p className="mt-0.5 text-sm text-text-muted">
                    {student.studentId} · {student.username}
                  </p>
                </div>
                <Badge
                  tone={student.status === 'active' ? 'success' : 'neutral'}
                >
                  {t(
                    student.status === 'active'
                      ? 'common.active'
                      : 'common.inactive',
                  )}
                </Badge>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge tone="primary">{levelName(student.levelId)}</Badge>
                <Badge
                  tone={summary.status === 'completed' ? 'success' : 'warning'}
                >
                  {t(
                    summary.status === 'completed'
                      ? 'evalStatus.completed'
                      : 'evalStatus.notCompleted',
                  )}
                </Badge>
                <Badge tone="neutral">
                  {t('students.colScore')}: {summary.score ?? '—'}
                </Badge>
              </div>
              <div className="mt-4 flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setProfileStudent(student)}
                >
                  <Eye className="h-4 w-4" />
                  {t('students.view')}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => openEdit(student)}
                >
                  <Pencil className="h-4 w-4" />
                  {t('common.edit')}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="ms-auto"
                  onClick={() => handleStatus(student)}
                >
                  {student.status === 'active' ? (
                    <UserX className="h-4 w-4" />
                  ) : (
                    <UserCheck className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="scrollbar-thin overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="bg-muted/40 text-text-muted">
              <tr>
                <th className="px-4 py-3 text-start font-medium">
                  {t('students.colName')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('students.colId')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('students.colUsername')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('students.colLevel')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('students.colStatus')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('students.colEvaluation')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('students.colScore')}
                </th>
                <th className="px-4 py-3 text-start font-medium">
                  {t('students.colActions')}
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(({ student, summary }) => (
                <tr key={student.id} className="border-t border-border">
                  <td className="px-4 py-3 font-medium text-text">
                    {student.fullName}
                  </td>
                  <td className="px-4 py-3 text-text-muted">
                    {student.studentId}
                  </td>
                  <td className="px-4 py-3 text-text-muted">
                    {student.username}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone="primary">{levelName(student.levelId)}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      tone={
                        student.status === 'active' ? 'success' : 'neutral'
                      }
                    >
                      {t(
                        student.status === 'active'
                          ? 'common.active'
                          : 'common.inactive',
                      )}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      tone={
                        summary.status === 'completed' ? 'success' : 'warning'
                      }
                    >
                      {t(
                        summary.status === 'completed'
                          ? 'evalStatus.completed'
                          : 'evalStatus.notCompleted',
                      )}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-text-muted">
                    {summary.score ?? '—'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setProfileStudent(student)}
                        aria-label={t('students.view')}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-muted/60 hover:text-text"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(student)}
                        aria-label={t('common.edit')}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-muted/60 hover:text-text"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatus(student)}
                        aria-label={t(
                          student.status === 'active'
                            ? 'common.inactive'
                            : 'common.active',
                        )}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-muted/60 hover:text-text"
                      >
                        {student.status === 'active' ? (
                          <UserX className="h-4 w-4" />
                        ) : (
                          <UserCheck className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <StudentFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        student={editing}
      />
      <StudentProfileModal
        open={Boolean(profileStudent)}
        onClose={() => setProfileStudent(null)}
        student={profileStudent}
        onEdit={openEdit}
      />
      <ImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        titleKey="import.titleStudents"
        noteKey="import.noteStudents"
        fields={[
          {
            key: 'fullName',
            labelKey: 'import.fieldFullName',
            required: true,
            aliases: ['name', 'full name', 'الاسم'],
          },
          {
            key: 'studentId',
            labelKey: 'import.fieldStudentId',
            required: true,
            aliases: ['id', 'student id', 'رقم الطالب'],
          },
          {
            key: 'username',
            labelKey: 'import.fieldUsername',
            aliases: ['user', 'اسم المستخدم'],
          },
          {
            key: 'level',
            labelKey: 'import.fieldLevel',
            required: true,
            aliases: ['المستوى'],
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
