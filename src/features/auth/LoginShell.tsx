import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { LanguageToggle } from '@/components/ui/LanguageToggle'
import { ThemeToggle } from '@/components/ui/ThemeToggle'

interface LoginShellProps {
  title: string
  subtitle: string
  children: ReactNode
  footer: ReactNode
}

export function LoginShell({
  title,
  subtitle,
  children,
  footer,
}: LoginShellProps) {
  const { t } = useTranslation()

  return (
    <div className="flex min-h-screen bg-bg">
      <aside className="relative hidden w-[44%] flex-col justify-between overflow-hidden bg-primary p-10 text-primary-fg lg:flex">
        <div className="pointer-events-none absolute -end-24 -top-24 h-72 w-72 rounded-full bg-primary-fg/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -start-24 h-80 w-80 rounded-full bg-primary-fg/10 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary-fg/15 text-sm font-bold">
            {t('common.appShort')}
          </span>
          <div>
            <p className="text-base font-semibold">{t('common.appName')}</p>
            <p className="text-xs text-primary-fg/70">
              {t('common.portalName')}
            </p>
          </div>
        </div>

        <div className="relative max-w-md">
          <h1 className="text-3xl font-semibold leading-tight">
            {t('login.subtitle')}
          </h1>
          <p className="mt-4 text-sm leading-6 text-primary-fg/80">
            {t('login.brandBody')}
          </p>
        </div>

        <p className="relative text-xs text-primary-fg/60">
          {t('common.portalName')}
        </p>
      </aside>

      <main className="flex flex-1 flex-col">
        <div className="flex items-center justify-between px-5 py-5 sm:px-8">
          <div className="flex items-center gap-3 lg:hidden">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary text-xs font-bold text-primary-fg">
              {t('common.appShort')}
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
            <h2 className="text-2xl font-semibold text-text">{title}</h2>
            <p className="mt-1 text-sm text-text-muted">{subtitle}</p>

            <div className="mt-6">{children}</div>

            <div className="mt-6 text-center text-sm text-text-muted">
              {footer}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
