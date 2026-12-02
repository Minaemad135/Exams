import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Loader2 } from 'lucide-react'
import type { Evaluator } from '@/types'
import { useDataStore } from '@/store/dataStore'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Field } from '@/components/ui/Field'

interface EvaluatorPasswordModalProps {
  open: boolean
  onClose: () => void
  evaluator: Evaluator | null
  onDone: () => void
}

export function EvaluatorPasswordModal({
  open,
  onClose,
  evaluator,
  onDone,
}: EvaluatorPasswordModalProps) {
  const { t } = useTranslation()
  const resetEvaluatorPassword = useDataStore((s) => s.resetEvaluatorPassword)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setPassword('')
    setError(null)
    setBusy(false)
  }, [open])

  if (!evaluator) return null

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (password.length < 6) {
      setError('errors.passwordTooShort')
      return
    }
    setBusy(true)
    try {
      const result = await resetEvaluatorPassword(evaluator.id, password)
      if (result.ok) {
        onClose()
        onDone()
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
      title={t('evaluators.resetPasswordTitle')}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="password-form" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {t('common.save')}
          </Button>
        </>
      }
    >
      <form id="password-form" onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-text-muted">{evaluator.fullName}</p>
        <Field
          label={t('evaluators.newPassword')}
          htmlFor="new-password"
          hint={t('evaluators.passwordHint')}
        >
          <Input
            id="new-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t('evaluators.passwordPlaceholder')}
            autoComplete="new-password"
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
  )
}
