import { NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import type { NavItem } from '@/lib/navigation'

interface NavListProps {
  items: NavItem[]
  onNavigate?: () => void
}

export function NavList({ items, onNavigate }: NavListProps) {
  const { t } = useTranslation()

  return (
    <nav className="flex flex-col gap-1">
      {items.map(({ to, labelKey, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
              isActive
                ? 'bg-primary text-primary-fg shadow-sm'
                : 'text-text-muted hover:bg-muted/70 hover:text-text',
            )
          }
        >
          <Icon className="h-5 w-5 shrink-0" />
          <span className="truncate">{t(labelKey)}</span>
        </NavLink>
      ))}
    </nav>
  )
}
