import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Loader2 } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { roleHome } from '@/lib/navigation'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Field } from '@/components/ui/Field'
import { LoginShell } from './LoginShell'

export function StaffLoginPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const loginStaff = useAuthStore((s) => s.loginStaff)

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (user) {
    return <Navigate to={roleHome[user.role]} replace />
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      const result = await loginStaff(username, password)
      if (result.ok) {
        navigate(roleHome[result.user.role], { replace: true })
      } else {
        setError(`login.${result.error}`)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <LoginShell
      title={t('login.staffTitle')}
      subtitle={t('login.staffSubtitle')}
      footer={
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Link
            to="/login"
            className="font-medium text-primary hover:underline"
          >
            {t('login.studentLogin')}
          </Link>
          <span className="text-text-muted/60">·</span>
          <Link
            to="/setup"
            className="font-medium text-primary hover:underline"
          >
            {t('login.firstTimeSetup')}
          </Link>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label={t('login.username')} htmlFor="username">
          <Input
            id="username"
            value={username}
            onChange={(e) => {
              setUsername(e.target.value)
              setError(null)
            }}
            placeholder={t('login.usernamePlaceholder')}
            autoComplete="username"
            autoFocus
            required
          />
        </Field>
        <Field label={t('login.password')} htmlFor="password">
          <Input
            id="password"
            type="password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              setError(null)
            }}
            placeholder={t('login.passwordPlaceholder')}
            autoComplete="current-password"
            required
          />
        </Field>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
          >
            {t(error)}
          </p>
        )}

        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitting ? t('login.signingIn') : t('login.signIn')}
        </Button>
      </form>
    </LoginShell>
  )
}
