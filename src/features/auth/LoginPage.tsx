import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  ClipboardCheck,
  GraduationCap,
  Loader2,
  ShieldCheck,
} from 'lucide-react'
import type { Role } from '@/types'
import { useAuthStore } from '@/store/authStore'
import { roleHome } from '@/lib/navigation'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Field } from '@/components/ui/Field'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import type { SegmentedOption } from '@/components/ui/SegmentedControl'
import { LanguageToggle } from '@/components/ui/LanguageToggle'
import { ThemeToggle } from '@/components/ui/ThemeToggle'

type LoginRole = Role

export function LoginPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const loginStaff = useAuthStore((s) => s.loginStaff)
  const loginStudent = useAuthStore((s) => s.loginStudent)

  const [role, setRole] = useState<LoginRole>('admin')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [identifier, setIdentifier] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (user) {
    return <Navigate to={roleHome[user.role]} replace />
  }

  const roleOptions: SegmentedOption<LoginRole>[] = [
    { value: 'admin', label: t('login.roleAdmin'), icon: ShieldCheck },
    { value: 'evaluator', label: t('login.roleEvaluator'), icon: ClipboardCheck },
    { value: 'student', label: t('login.roleStudent'), icon: GraduationCap },
  ]

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      if (role === 'student') {
        const result = loginStudent(identifier)
        if (result.ok) {
          navigate(roleHome.student, { replace: true })
        } else {
          setError(`login.${result.error}`)
        }
        return
      }

      const result = await loginStaff(role, username, password)
      if (result.ok) {
        navigate(roleHome[role], { replace: true })
      } else {
        setError(`login.${result.error}`)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen bg-bg">
      <aside className="relative hidden w-[44%] flex-col justify-between overflow-hidden bg-primary p-10 text-primary-fg lg:flex">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary-fg/15 text-sm font-bold">
            SEP
          </span>
          <div>
            <p className="text-base font-semibold">{t('common.appName')}</p>
            <p className="text-xs text-primary-fg/70">
              {t('common.demoBadge')}
            </p>
          </div>
        </div>

        <div className="max-w-md">
          <h1 className="text-3xl font-semibold leading-tight">
            {t('login.subtitle')}
          </h1>
          <ul className="mt-8 space-y-4 text-sm text-primary-fg/85">
            <li className="flex items-center gap-3">
              <ShieldCheck className="h-5 w-5 shrink-0" />
              {t('login.roleAdmin')}
            </li>
            <li className="flex items-center gap-3">
              <ClipboardCheck className="h-5 w-5 shrink-0" />
              {t('login.roleEvaluator')}
            </li>
            <li className="flex items-center gap-3">
              <GraduationCap className="h-5 w-5 shrink-0" />
              {t('login.roleStudent')}
            </li>
          </ul>
        </div>

        <p className="text-xs text-primary-fg/60">{t('common.demoBadge')}</p>
      </aside>

      <main className="flex flex-1 flex-col">
        <div className="flex items-center justify-between px-5 py-5 sm:px-8">
          <div className="flex items-center gap-3 lg:hidden">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary text-xs font-bold text-primary-fg">
              SEP
            </span>
            <span className="text-sm font-semibold text-text">
              {t('common.appName')}
            </span>
          </div>
          <div className="ms-auto flex items-center gap-2">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 pb-12 sm:px-8">
          <div className="w-full max-w-md">
            <h2 className="text-2xl font-semibold text-text">
              {t('login.title')}
            </h2>
            <p className="mt-1 text-sm text-text-muted">{t('login.subtitle')}</p>

            <div className="mt-6">
              <SegmentedControl
                options={roleOptions}
                value={role}
                onChange={(next) => {
                  setRole(next)
                  setError(null)
                }}
                ariaLabel={t('login.title')}
              />
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {role === 'student' ? (
                <Field
                  label={t('login.studentIdentifier')}
                  htmlFor="identifier"
                >
                  <Input
                    id="identifier"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={t('login.studentIdentifierPlaceholder')}
                    autoComplete="username"
                    required
                  />
                </Field>
              ) : (
                <>
                  <Field label={t('login.username')} htmlFor="username">
                    <Input
                      id="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={t('login.usernamePlaceholder')}
                      autoComplete="username"
                      required
                    />
                  </Field>
                  <Field label={t('login.password')} htmlFor="password">
                    <Input
                      id="password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t('login.passwordPlaceholder')}
                      autoComplete="current-password"
                      required
                    />
                  </Field>
                </>
              )}

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
                >
                  {t(error)}
                </p>
              )}

              <Button
                type="submit"
                className="w-full"
                disabled={submitting}
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {submitting ? t('login.signingIn') : t('login.signIn')}
              </Button>
            </form>

            <div className="mt-6 rounded-xl border border-border bg-bg-subtle/70 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                {t('login.demoHint')}
              </p>
              <ul className="mt-2 space-y-1 text-xs text-text-muted">
                <li>{t('login.adminDemo')}</li>
                <li>{t('login.evaluatorDemo')}</li>
                <li>{t('login.studentDemo')}</li>
              </ul>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
