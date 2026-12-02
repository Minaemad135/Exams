import { useTranslation } from 'react-i18next'
import { Languages, Moon, Sun } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { useUiStore } from '@/store/uiStore'
import type { Language, Theme } from '@/store/uiStore'
import { PageHeader } from '@/components/ui/PageHeader'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { SegmentedControl } from '@/components/ui/SegmentedControl'

export function SettingsPage() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const theme = useUiStore((s) => s.theme)
  const setTheme = useUiStore((s) => s.setTheme)
  const language = useUiStore((s) => s.language)
  const setLanguage = useUiStore((s) => s.setLanguage)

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

      <Card>
        <CardHeader>
          <div>
            <h2 className="text-sm font-semibold text-text">
              {t('settings.demoData')}
            </h2>
            <p className="text-xs text-text-muted">
              {t('settings.demoDataBody')}
            </p>
          </div>
        </CardHeader>
      </Card>
    </div>
  )
}
