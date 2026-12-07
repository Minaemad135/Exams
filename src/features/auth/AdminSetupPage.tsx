import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Loader2, ShieldCheck } from 'lucide-react'
import { rpcApi } from '@/lib/rpcApi'
import { isSupabaseConfigured } from '@/lib/supabase'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Field'
import { Input } from '@/components/ui/Input'
import { LoginShell } from './LoginShell'

type SetupState = 'loading' | 'ready' | 'initialized' | 'success' | 'error'

export function AdminSetupPage() {
  const { t } = useTranslation()
  const [state, setState] = useState<SetupState>('loading')
  const [token, setToken] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function loadStatus() {
      if (!isSupabaseConfigured) {
        if (!cancelled) {
          setState('error')
          setError('setup.notConfigured')
        }
        return
      }

      try {
        const result = await rpcApi.setupStatus()
        if (cancelled) return

        if (!result.ok) {
          setState('error')
          setError(`errors.${result.error}`)
          return
        }

        setState(result.adminInitialized ? 'initialized' : 'ready')
      } catch (caught) {
        if (cancelled) return
        setState('error')
        setError(
          caught instanceof Error ? caught.message : 'errors.unknown',
        )
      }
    }

    void loadStatus()

    return () => {
      cancelled = true
    }
  }, [])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    if (!token.trim()) {
      setError('errors.required')
      return
    }

    if (password.length < 6) {
      setError('errors.passwordTooShort')
      return
    }

    if (password !== confirmPassword) {
      setError('setup.passwordMismatch')
      return
    }

    setSubmitting(true)

    try {
      const result = await rpcApi.bootstrapAdmin(token.trim(), password)
      if (result.ok) {
        setState('success')
      } else if (result.error === 'alreadyInitialized') {
        setState('initialized')
      } else {
        setError(`errors.${result.error}`)
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'errors.unknown')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <LoginShell
      title={t('setup.title')}
      subtitle={t('setup.subtitle')}
      footer={
        <Link
          to="/staff/login"
          className="font-medium text-primary hover:underline"
        >
          {t('setup.goToLogin')}
        </Link>
      }
    >
      {state === 'loading' && (
        <div className="flex items-center gap-2 text-sm text-text-muted">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t('setup.loading')}
        </div>
      )}

      {state === 'initialized' && (
        <div className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-text">
          {t('setup.alreadyInitialized')}
        </div>
      )}

      {state === 'success' && (
        <div className="flex items-start gap-3 rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-text">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-success" />
          <span>{t('setup.success')}</span>
        </div>
      )}

      {state === 'error' && error && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error.startsWith('errors.') || error.startsWith('setup.')
            ? t(error)
            : error}
          {error === 'setup.notConfigured' && (
            <p className="mt-1 text-xs">{t('setup.configHint')}</p>
          )}
        </div>
      )}

      {state === 'ready' && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label={t('setup.token')} htmlFor="setup-token">
            <Input
              id="setup-token"
              value={token}
              onChange={(event) => {
                setToken(event.target.value)
                setError(null)
              }}
              placeholder={t('setup.tokenPlaceholder')}
              autoComplete="one-time-code"
              autoFocus
              required
            />
          </Field>

          <Field label={t('setup.password')} htmlFor="setup-password">
            <Input
              id="setup-password"
              type="password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                setError(null)
              }}
              autoComplete="new-password"
              required
            />
          </Field>

          <Field
            label={t('setup.confirmPassword')}
            htmlFor="setup-confirm-password"
          >
            <Input
              id="setup-confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value)
                setError(null)
              }}
              autoComplete="new-password"
              required
            />
          </Field>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
            >
              {error.startsWith('errors.') || error.startsWith('setup.')
                ? t(error)
                : error}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting ? t('setup.submitting') : t('setup.submit')}
          </Button>
        </form>
      )}
    </LoginShell>
  )
}
