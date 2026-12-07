import { useTranslation } from 'react-i18next'
import { LogOut } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { useNavigate } from 'react-router-dom'

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

export function UserSummary() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()

  if (!user) return null

  const handleLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-bg-subtle/60 p-2.5">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/15 text-xs font-semibold text-primary">
        {initials(user.fullName)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-text">{user.fullName}</p>
        <p className="truncate text-xs text-text-muted">
          {t(`roles.${user.role}`)} · {user.username}
        </p>
      </div>
      <button
        type="button"
        onClick={handleLogout}
        aria-label={t('common.logout')}
        title={t('common.logout')}
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-danger/10 hover:text-danger"
      >
        <LogOut className="h-4 w-4" />
      </button>
    </div>
  )
}
