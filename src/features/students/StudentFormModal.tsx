import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Loader2, Wand2 } from 'lucide-react'
import type { AccountStatus, Student } from '@/types'
import { useDataStore } from '@/store/dataStore'
import { generateUsername } from '@/lib/students'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Field } from '@/components/ui/Field'

interface StudentFormModalProps {
  open: boolean
  onClose: () => void
  student?: Student | null
}

export function StudentFormModal({
  open,
  onClose,
  student,
}: StudentFormModalProps) {
  const { t } = useTranslation()
  const levels = useDataStore((s) => s.levels)
  const students = useDataStore((s) => s.students)
  const addStudent = useDataStore((s) => s.addStudent)
  const updateStudent = useDataStore((s) => s.updateStudent)

  const [fullName, setFullName] = useState('')
  const [studentId, setStudentId] = useState('')
  const [username, setUsername] = useState('')
  const [levelId, setLevelId] = useState('')
  const [status, setStatus] = useState<AccountStatus>('active')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setFullName(student?.fullName ?? '')
    setStudentId(student?.studentId ?? '')
    setUsername(student?.username ?? '')
    setLevelId(student?.levelId ?? levels[0]?.id ?? '')
    setStatus(student?.status ?? 'active')
    setError(null)
    setBusy(false)
  }, [open, student, levels])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setError(null)
    setBusy(true)
    try {
      const input = { fullName, studentId, username, levelId, status }
      const result = student
        ? await updateStudent(student.id, input)
        : await addStudent(input)
      if (result.ok) {
        onClose()
      } else {
        setError(`errors.${result.error}`)
      }
    } finally {
      setBusy(false)
    }
  }

  const handleGenerate = () => {
    const existing = students
      .filter((s) => s.id !== student?.id)
      .map((s) => s.username)
    setUsername(generateUsername(fullName, studentId, existing))
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t(student ? 'students.editTitle' : 'students.addTitle')}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="student-form" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {t('common.save')}
          </Button>
        </>
      }
    >
      <form id="student-form" onSubmit={handleSubmit} className="space-y-4">
        <Field label={t('students.fullName')} htmlFor="fullName">
          <Input
            id="fullName"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={t('students.fullNamePlaceholder')}
            required
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('students.studentId')} htmlFor="studentId">
            <Input
              id="studentId"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              placeholder={t('students.studentIdPlaceholder')}
              required
            />
          </Field>
          <Field label={t('students.level')} htmlFor="levelId">
            <Select
              id="levelId"
              value={levelId}
              onChange={(e) => setLevelId(e.target.value)}
              required
            >
              {levels.map((level) => (
                <option key={level.id} value={level.id}>
                  {level.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field
          label={t('students.username')}
          htmlFor="username"
          hint={t('students.autoUsernameHint')}
        >
          <div className="flex gap-2">
            <Input
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={t('students.usernamePlaceholder')}
            />
            <Button
              type="button"
              variant="outline"
              onClick={handleGenerate}
              className="shrink-0"
              title={t('students.autoUsername')}
            >
              <Wand2 className="h-4 w-4" />
              <span className="hidden sm:inline">
                {t('students.autoUsername')}
              </span>
            </Button>
          </div>
        </Field>

        <Field label={t('students.status')} htmlFor="status">
          <Select
            id="status"
            value={status}
            onChange={(e) => setStatus(e.target.value as AccountStatus)}
          >
            <option value="active">{t('common.active')}</option>
            <option value="inactive">{t('common.inactive')}</option>
          </Select>
        </Field>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
          >
            {t(error)}
          </p>
        )}
      </form>
    </Modal>
  )
}
