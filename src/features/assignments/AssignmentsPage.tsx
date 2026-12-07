import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Search, Shuffle, Users } from 'lucide-react'
import type { AccessMode } from '@/types'
import { useDataStore } from '@/store/dataStore'
import { PageHeader } from '@/components/ui/PageHeader'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { EmptyState } from '@/components/ui/EmptyState'

export function AssignmentsPage() {
  const { t } = useTranslation()
  const evaluators = useDataStore((s) => s.evaluators)
  const levels = useDataStore((s) => s.levels)
  const students = useDataStore((s) => s.students)
  const assignments = useDataStore((s) => s.assignments)
  const setAssignment = useDataStore((s) => s.setAssignment)

  const [evaluatorId, setEvaluatorId] = useState(evaluators[0]?.id ?? '')
  const [mode, setMode] = useState<AccessMode>('assigned')
  const [levelIds, setLevelIds] = useState<string[]>([])
  const [studentIds, setStudentIds] = useState<string[]>([])
  const [search, setSearch] = useState('')
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!evaluatorId && evaluators[0]) {
      setEvaluatorId(evaluators[0].id)
    }
  }, [evaluatorId, evaluators])

  useEffect(() => {
    const assignment = assignments.find((a) => a.evaluatorId === evaluatorId)
    setMode(assignment?.mode ?? 'assigned')
    setLevelIds(assignment?.levelIds ?? [])
    setStudentIds(assignment?.studentIds ?? [])
  }, [evaluatorId, assignments])

  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'active'),
    [students],
  )

  const effective = useMemo(() => {
    if (mode === 'all') return activeStudents
    const levelSet = new Set(levelIds)
    const studentSet = new Set(studentIds)
    return activeStudents.filter(
      (s) => levelSet.has(s.levelId) || studentSet.has(s.id),
    )
  }, [mode, activeStudents, levelIds, studentIds])

  const searchedStudents = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return activeStudents
    return activeStudents.filter(
      (s) =>
        s.fullName.toLowerCase().includes(term) ||
        s.studentId.toLowerCase().includes(term),
    )
  }, [activeStudents, search])

  const toggle = (list: string[], value: string) =>
    list.includes(value)
      ? list.filter((v) => v !== value)
      : [...list, value]

  const levelName = (id: string) =>
    levels.find((l) => l.id === id)?.name ?? '—'

  const handleSave = async () => {
    if (!evaluatorId) return
    setError(null)
    const result = await setAssignment(evaluatorId, {
      mode,
      levelIds,
      studentIds,
    })
    setSaved(result.ok)
    if (!result.ok) setError(`errors.${result.error}`)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.assignments')}
        description={t('pages.assignments')}
      />

      {evaluators.length === 0 ? (
        <EmptyState icon={Users} title={t('assignments.noEvaluator')} />
      ) : (
        <>
          <Card>
            <CardBody className="flex flex-wrap items-center gap-3">
              <label className="text-sm font-medium text-text">
                {t('assignments.selectEvaluator')}
              </label>
              <div className="min-w-[220px]">
                <Select
                  value={evaluatorId}
                  onChange={(e) => {
                    setEvaluatorId(e.target.value)
                    setSaved(false)
                    setError(null)
                  }}
                >
                  {evaluators.map((evaluator) => (
                    <option key={evaluator.id} value={evaluator.id}>
                      {evaluator.fullName} ({evaluator.username})
                    </option>
                  ))}
                </Select>
              </div>
              {saved && (
                <Badge tone="success" className="ms-auto">
                  <Check className="h-3.5 w-3.5" />
                  {t('assignments.saved')}
                </Badge>
              )}
            </CardBody>
          </Card>

          <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
            <Card>
              <CardHeader>
                <h2 className="text-sm font-semibold text-text">
                  {t('assignments.mode')}
                </h2>
              </CardHeader>
              <CardBody className="space-y-5">
                <SegmentedControl<AccessMode>
                  options={[
                    { value: 'all', label: t('assignments.modeAll') },
                    { value: 'assigned', label: t('assignments.modeAssigned') },
                  ]}
                  value={mode}
                  onChange={(value) => {
                    setMode(value)
                    setSaved(false)
                    setError(null)
                  }}
                />
                <p className="text-sm text-text-muted">
                  {mode === 'all'
                    ? t('assignments.modeAllDesc')
                    : t('assignments.modeAssignedDesc')}
                </p>

                {mode === 'all' ? (
                  <p className="rounded-xl border border-border bg-bg-subtle/60 px-3 py-2 text-xs text-text-muted">
                    {t('assignments.allNote')}
                  </p>
                ) : (
                  <div className="space-y-5">
                    <section>
                      <h3 className="mb-2 text-sm font-medium text-text">
                        {t('assignments.levels')}
                      </h3>
                      {levels.length === 0 ? (
                        <p className="text-sm text-text-muted">
                          {t('assignments.noLevels')}
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {levels.map((level) => {
                            const selected = levelIds.includes(level.id)
                            return (
                              <button
                                key={level.id}
                                type="button"
                                onClick={() => {
                                  setLevelIds((prev) =>
                                    toggle(prev, level.id),
                                  )
                                  setSaved(false)
                                  setError(null)
                                }}
                                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors ${
                                  selected
                                    ? 'border-primary bg-primary/10 text-primary'
                                    : 'border-border bg-surface text-text-muted hover:bg-muted/50'
                                }`}
                              >
                                <span
                                  className={`flex h-4 w-4 items-center justify-center rounded border ${
                                    selected
                                      ? 'border-primary bg-primary text-primary-fg'
                                      : 'border-border'
                                  }`}
                                >
                                  {selected && <Check className="h-3 w-3" />}
                                </span>
                                {level.name}
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </section>

                    <section>
                      <h3 className="mb-2 text-sm font-medium text-text">
                        {t('assignments.students')}
                      </h3>
                      <div className="relative mb-2">
                        <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                        <Input
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder={t('assignments.searchStudents')}
                          className="ps-9"
                        />
                      </div>
                      <div className="scrollbar-thin max-h-64 space-y-1 overflow-y-auto rounded-xl border border-border p-2">
                        {searchedStudents.length === 0 ? (
                          <p className="px-2 py-4 text-center text-sm text-text-muted">
                            {t('assignments.noStudents')}
                          </p>
                        ) : (
                          searchedStudents.map((student) => {
                            const coveredByLevel = levelIds.includes(
                              student.levelId,
                            )
                            const selected =
                              coveredByLevel ||
                              studentIds.includes(student.id)
                            return (
                              <label
                                key={student.id}
                                className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-muted/50"
                              >
                                <input
                                  type="checkbox"
                                  checked={selected}
                                  onChange={() => {
                                    setStudentIds((prev) =>
                                      toggle(prev, student.id),
                                    )
                                    setSaved(false)
                                    setError(null)
                                  }}
                                  className="h-4 w-4 accent-primary"
                                />
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-text">
                                    {student.fullName}
                                  </span>
                                  <span className="block text-xs text-text-muted">
                                    {student.studentId} ·{' '}
                                    {levelName(student.levelId)}
                                  </span>
                                </span>
                                {coveredByLevel && (
                                  <Badge tone="neutral">
                                    {t('assignments.viaLevel')}
                                  </Badge>
                                )}
                              </label>
                            )
                          })
                        )}
                      </div>
                    </section>
                  </div>
                )}

                <div className="flex flex-col items-end gap-2">
                  {error && (
                    <p className="text-sm text-danger">{t(error)}</p>
                  )}
                  <Button onClick={handleSave}>
                    <Shuffle className="h-4 w-4" />
                    {t('assignments.save')}
                  </Button>
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-text">
                    {t('assignments.effective')}
                  </h2>
                  <Badge tone="primary">
                    {t('assignments.count', { count: effective.length })}
                  </Badge>
                </div>
              </CardHeader>
              <CardBody>
                {effective.length === 0 ? (
                  <p className="text-sm text-text-muted">
                    {t('assignments.noStudents')}
                  </p>
                ) : (
                  <ul className="scrollbar-thin max-h-[420px] space-y-2 overflow-y-auto">
                    {effective.map((student) => (
                      <li
                        key={student.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-text">
                            {student.fullName}
                          </p>
                          <p className="text-xs text-text-muted">
                            {student.studentId}
                          </p>
                        </div>
                        <Badge tone="neutral">
                          {levelName(student.levelId)}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
