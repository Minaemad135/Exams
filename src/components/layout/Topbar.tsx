import { Menu } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useUiStore } from '@/store/uiStore'
import { LanguageToggle } from '@/components/ui/LanguageToggle'
import { ThemeToggle } from '@/components/ui/ThemeToggle'

export function Topbar() {
  const { t } = useTranslation()
  const toggleMobileNav = useUiStore((s) => s.toggleMobileNav)

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-surface/85 px-4 backdrop-blur sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={toggleMobileNav}
        aria-label={t('common.menu')}
        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-text lg:hidden"
      >
        <Menu className="h-5 w-5" />
      </button>

      <div className="ms-auto flex items-center gap-2">
        <LanguageToggle />
        <ThemeToggle />
      </div>
    </header>
  )
}
