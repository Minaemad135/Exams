import { useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Languages, Loader2, Moon, Sun } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { useUiStore } from '@/store/uiStore'
import type { Language, Theme } from '@/store/uiStore'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { Field } from '@/components/ui/Field'
import { Input } from '@/components/ui/Input'
import { SegmentedControl } from '@/components/ui/SegmentedControl'

export function SettingsPage() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const changePassword = useAuthStore((s) => s.changePassword)
  const theme = useUiStore((s) => s.theme)
  const setTheme = useUiStore((s) => s.setTheme)
  const language = useUiStore((s) => s.language)
  const setLanguage = useUiStore((s) => s.setLanguage)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null)
  const [changingPassword, setChangingPassword] = useState(false)

  const clearPasswordFeedback = () => {
    setPasswordError(null)
    setPasswordMessage(null)
  }

  const handleChangePassword = async (event: FormEvent) => {
    event.preventDefault()
    if (changingPassword) return
    clearPasswordFeedback()

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError('errors.required')
      return
    }
    if (newPassword.length < 6) {
      setPasswordError('errors.passwordTooShort')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('settings.passwordMismatch')
      return
    }

    setChangingPassword(true)
    const result = await changePassword(currentPassword, newPassword)
    setChangingPassword(false)

    if (result.ok) {
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPasswordMessage('settings.passwordChanged')
      return
    }

    if (result.error === 'invalidCredentials') {
      setPasswordError('settings.currentPasswordIncorrect')
    } else if (result.error === 'unauthorized') {
      setPasswordError('errors.unauthorized')
    } else if (result.error === 'required') {
      setPasswordError('errors.required')
    } else if (result.error === 'passwordTooShort') {
      setPasswordError('errors.passwordTooShort')
    } else {
      setPasswordError('login.loadFailed')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('common.settings')}
        description={t('pages.settings')}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <h2 className="text-sm font-semibold text-text">
                {t('settings.display')}
              </h2>
              <p className="text-xs text-text-muted">
                {t('settings.displayBody')}
              </p>
            </div>
          </CardHeader>
          <CardBody className="space-y-5">
            <div className="space-y-2">
              <p className="text-sm font-medium text-text">
                {t('common.theme')}
              </p>
              <SegmentedControl<Theme>
                options={[
                  { value: 'light', label: t('common.light'), icon: Sun },
                  { value: 'dark', label: t('common.dark'), icon: Moon },
                ]}
                value={theme}
                onChange={setTheme}
              />
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium text-text">
                {t('common.language')}
              </p>
              <SegmentedControl<Language>
                options={[
                  { value: 'en', label: t('common.english'), icon: Languages },
                  { value: 'ar', label: t('common.arabic'), icon: Languages },
                ]}
                value={language}
                onChange={setLanguage}
              />
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <h2 className="text-sm font-semibold text-text">
                {t('settings.account')}
              </h2>
              <p className="text-xs text-text-muted">
                {t('settings.accountBody')}
              </p>
            </div>
          </CardHeader>
          <CardBody>
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-text-muted">{t('settings.fullName')}</dt>
                <dd className="font-medium text-text">{user?.fullName}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-text-muted">{t('settings.username')}</dt>
                <dd className="font-medium text-text">{user?.username}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-text-muted">{t('settings.role')}</dt>
                <dd className="font-medium text-text">
                  {user ? t(`roles.${user.role}`) : '—'}
                </dd>
              </div>
              {user?.studentId && (
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-text-muted">
                    {t('login.studentIdentifier')}
                  </dt>
                  <dd className="font-medium text-text">{user.studentId}</dd>
                </div>
              )}
            </dl>
          </CardBody>
        </Card>
      </div>

      {user && user.role !== 'student' && (
        <Card>
          <CardHeader>
            <div>
              <h2 className="text-sm font-semibold text-text">
                {t('settings.password')}
              </h2>
              <p className="text-xs text-text-muted">
                {t('settings.passwordBody')}
              </p>
            </div>
          </CardHeader>
          <CardBody>
            <form
              onSubmit={handleChangePassword}
              className="space-y-4"
            >
              <div className="grid gap-4 md:grid-cols-3">
                <Field
                  label={t('settings.currentPassword')}
                  htmlFor="current-password"
                >
                  <Input
                    id="current-password"
                    type="password"
                    value={currentPassword}
                    onChange={(event) => {
                      setCurrentPassword(event.target.value)
                      clearPasswordFeedback()
                    }}
                    autoComplete="current-password"
                    required
                  />
                </Field>
                <Field
                  label={t('settings.newPassword')}
                  htmlFor="new-password"
                  hint={t('settings.passwordHint')}
                >
                  <Input
                    id="new-password"
                    type="password"
                    value={newPassword}
                    onChange={(event) => {
                      setNewPassword(event.target.value)
                      clearPasswordFeedback()
                    }}
                    autoComplete="new-password"
                    required
                  />
                </Field>
                <Field
                  label={t('settings.confirmNewPassword')}
                  htmlFor="confirm-new-password"
                >
                  <Input
                    id="confirm-new-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(event) => {
                      setConfirmPassword(event.target.value)
                      clearPasswordFeedback()
                    }}
                    autoComplete="new-password"
                    required
                  />
                </Field>
              </div>

              {passwordMessage && (
                <p className="rounded-xl border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">
                  {t(passwordMessage)}
                </p>
              )}
              {passwordError && (
                <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
                  {t(passwordError)}
                </p>
              )}

              <div className="flex justify-end">
                <Button type="submit" disabled={changingPassword}>
                  {changingPassword && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  {changingPassword
                    ? t('settings.updatingPassword')
                    : t('settings.updatePassword')}
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>
      )}
    </div>
  )
}
