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

export function StudentLoginPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const loginStudent = useAuthStore((s) => s.loginStudent)

  const [identifier, setIdentifier] = useState('')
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
      const result = await loginStudent(identifier)
      if (result.ok) {
        navigate(roleHome.student, { replace: true })
      } else {
        setError(`login.${result.error}`)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <LoginShell
      title={t('login.studentTitle')}
      subtitle={t('login.studentSubtitle')}
      footer={
        <Link
          to="/staff/login"
          className="font-medium text-primary hover:underline"
        >
          {t('login.staffLogin')}
        </Link>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label={t('login.studentCode')} htmlFor="identifier">
          <Input
            id="identifier"
            value={identifier}
            onChange={(e) => {
              setIdentifier(e.target.value)
              setError(null)
            }}
            placeholder={t('login.studentCodePlaceholder')}
            autoComplete="username"
            autoFocus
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
