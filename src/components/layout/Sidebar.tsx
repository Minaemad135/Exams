import { useAuthStore } from '@/store/authStore'
import { navigationByRole } from '@/lib/navigation'
import { Brand } from './Brand'
import { NavList } from './NavList'
import { UserSummary } from './UserSummary'

export function Sidebar() {
  const user = useAuthStore((s) => s.user)
  if (!user) return null

  const items = navigationByRole[user.role]

  return (
    <aside className="fixed inset-y-0 start-0 z-40 hidden w-64 flex-col border-e border-border bg-surface lg:flex">
      <div className="px-5 py-5">
        <Brand />
      </div>
      <div className="scrollbar-thin flex-1 overflow-y-auto px-3 pb-4">
        <NavList items={items} />
      </div>
      <div className="border-t border-border p-3">
        <UserSummary />
      </div>
    </aside>
  )
}
