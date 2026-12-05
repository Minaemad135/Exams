import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { roleHome } from '@/lib/navigation'
import { useAuthStore } from '@/store/authStore'

export function Brand({ onClick }: { onClick?: () => void }) {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const home = user ? roleHome[user.role] : '/login'

  return (
    <Link
      to={home}
      onClick={onClick}
      className="flex items-center gap-3"
    >
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-sm font-bold text-primary-fg">
        {t('common.appShort')}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-text">
          {t('common.appName')}
        </span>
        <span className="block text-xs text-text-muted">
          {t('common.portalName')}
        </span>
      </span>
    </Link>
  )
}
