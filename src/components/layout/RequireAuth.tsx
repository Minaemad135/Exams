import { Navigate, Outlet } from 'react-router-dom'
import type { Role } from '@/types'
import { useAuthStore } from '@/store/authStore'
import { roleHome } from '@/lib/navigation'

export function RequireAuth({ role }: { role?: Role }) {
  const user = useAuthStore((s) => s.user)

  if (!user) {
    return (
      <Navigate
        to={role === 'student' || !role ? '/login' : '/staff/login'}
        replace
      />
    )
  }
  if (role && user.role !== role) {
    return <Navigate to={roleHome[user.role]} replace />
  }
  return <Outlet />
}
