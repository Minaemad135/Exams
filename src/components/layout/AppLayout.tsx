import { Outlet, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { Button } from '@/components/ui/Button'
import { Sidebar } from './Sidebar'
import { MobileDrawer } from './MobileDrawer'
import { Topbar } from './Topbar'

export function AppLayout() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const impersonator = useAuthStore((s) => s.impersonator)
  const returnToAdmin = useAuthStore((s) => s.returnToAdmin)

  const handleReturn = async () => {
    await returnToAdmin()
    navigate('/admin/dashboard', { replace: true })
  }

  return (
    <div className="min-h-screen bg-bg">
      <Sidebar />
      <MobileDrawer />
      <div className="lg:ps-64">
        <Topbar />
        {impersonator && (
          <div className="sticky top-16 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-warning/30 bg-warning/15 px-4 py-2 text-sm text-warning sm:px-6 lg:px-8">
            <span className="inline-flex items-center gap-2 font-medium">
              <ShieldCheck className="h-4 w-4" />
              {t('studentPortal.impersonationBanner')}
            </span>
            <Button size="sm" variant="outline" onClick={handleReturn}>
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              {t('studentPortal.returnToAdmin')}
            </Button>
          </div>
        )}
        <main className="mx-auto w-full max-w-7xl animate-fade-in px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
