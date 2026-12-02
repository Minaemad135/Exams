import { useTranslation } from 'react-i18next'
import { GraduationCap, Settings } from 'lucide-react'
import { WelcomePanel } from '@/components/dashboard/WelcomePanel'

export function StudentDashboard() {
  const { t } = useTranslation()

  return (
    <WelcomePanel
      title={t('dashboard.studentTitle')}
      body={t('dashboard.studentBody')}
      links={[
        {
          to: '/student/results',
          labelKey: 'nav.myResults',
          icon: GraduationCap,
        },
        { to: '/student/settings', labelKey: 'nav.settings', icon: Settings },
      ]}
    />
  )
}
