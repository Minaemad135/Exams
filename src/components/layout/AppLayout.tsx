import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { MobileDrawer } from './MobileDrawer'
import { Topbar } from './Topbar'

export function AppLayout() {
  return (
    <div className="min-h-screen bg-bg">
      <Sidebar />
      <MobileDrawer />
      <div className="lg:ps-64">
        <Topbar />
        <main className="mx-auto w-full max-w-7xl animate-fade-in px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
