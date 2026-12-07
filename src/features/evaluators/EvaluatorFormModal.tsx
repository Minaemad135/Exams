import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Loader2 } from 'lucide-react'
import type { AccountStatus, Evaluator } from '@/types'
import { useDataStore } from '@/store/dataStore'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Field } from '@/components/ui/Field'

interface EvaluatorFormModalProps {
  open: boolean
  onClose: () => void
  evaluator?: Evaluator | null
}

export function EvaluatorFormModal({
  open,
  onClose,
  evaluator,
}: EvaluatorFormModalProps) {
  const { t } = useTranslation()
  const addEvaluator = useDataStore((s) => s.addEvaluator)
  const updateEvaluator = useDataStore((s) => s.updateEvaluator)

  const [fullName, setFullName] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [status, setStatus] = useState<AccountStatus>('active')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setFullName(evaluator?.fullName ?? '')
    setUsername(evaluator?.username ?? '')
    setPassword('')
    setStatus(evaluator?.status ?? 'active')
    setError(null)
    setBusy(false)
  }, [open, evaluator])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setError(null)

    if (!evaluator && password.length < 6) {
      setError('errors.passwordTooShort')
      return
    }

    setBusy(true)
    try {
      const input = { fullName, username, status }
      const result = evaluator
        ? await updateEvaluator(evaluator.id, input)
        : await addEvaluator(input, password)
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
      title={t(evaluator ? 'evaluators.editTitle' : 'evaluators.addTitle')}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="evaluator-form" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {t('common.save')}
          </Button>
        </>
      }
    >
      <form id="evaluator-form" onSubmit={handleSubmit} className="space-y-4">
        <Field label={t('evaluators.fullName')} htmlFor="evaluator-name">
          <Input
            id="evaluator-name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={t('evaluators.fullNamePlaceholder')}
            required
          />
        </Field>

        <Field label={t('evaluators.username')} htmlFor="evaluator-username">
          <Input
            id="evaluator-username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder={t('evaluators.usernamePlaceholder')}
            autoComplete="off"
            required
          />
        </Field>

        {!evaluator && (
          <Field
            label={t('evaluators.password')}
            htmlFor="evaluator-password"
            hint={t('evaluators.passwordHint')}
          >
            <Input
              id="evaluator-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('evaluators.passwordPlaceholder')}
              autoComplete="new-password"
              required
            />
          </Field>
        )}

        <Field label={t('evaluators.status')} htmlFor="evaluator-status">
          <Select
            id="evaluator-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as AccountStatus)}
          >
            <option value="active">{t('common.active')}</option>
            <option value="inactive">{t('common.inactive')}</option>
          </Select>
        </Field>

        {error && (
          <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {t(error)}
          </p>
        )}
      </form>
    </Modal>
  )
}
