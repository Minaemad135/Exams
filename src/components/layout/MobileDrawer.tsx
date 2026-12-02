import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/store/authStore'
import { useUiStore } from '@/store/uiStore'
import { navigationByRole } from '@/lib/navigation'
import { Brand } from './Brand'
import { NavList } from './NavList'
import { UserSummary } from './UserSummary'

export function MobileDrawer() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const open = useUiStore((s) => s.mobileNavOpen)
  const setOpen = useUiStore((s) => s.setMobileNavOpen)

  if (!user) return null

  const items = navigationByRole[user.role]

  return (
    <div
      className={`fixed inset-0 z-50 lg:hidden ${open ? '' : 'pointer-events-none'}`}
      aria-hidden={!open}
    >
      <div
        onClick={() => setOpen(false)}
        className={`absolute inset-0 bg-black/40 transition-opacity ${
          open ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <aside
        className={`absolute inset-y-0 start-0 flex w-72 max-w-[82%] flex-col border-e border-border bg-surface shadow-xl transition-transform duration-200 ${
          open
            ? 'translate-x-0'
            : '-translate-x-full rtl:translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-5 py-5">
          <Brand onClick={() => setOpen(false)} />
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={t('common.close')}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-text-muted hover:bg-muted/60"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="scrollbar-thin flex-1 overflow-y-auto px-3 pb-4">
          <NavList items={items} onNavigate={() => setOpen(false)} />
        </div>
        <div className="border-t border-border p-3">
          <UserSummary />
        </div>
      </aside>
    </div>
  )
}
