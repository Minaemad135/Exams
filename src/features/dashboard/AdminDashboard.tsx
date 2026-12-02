import { useTranslation } from 'react-i18next'
import {
  BarChart3,
  CalendarRange,
  ClipboardList,
  ListChecks,
  Send,
  Shuffle,
  UserCog,
  Users,
} from 'lucide-react'
import { WelcomePanel } from '@/components/dashboard/WelcomePanel'

export function AdminDashboard() {
  const { t } = useTranslation()

  return (
    <WelcomePanel
      title={t('dashboard.adminTitle')}
      body={t('dashboard.adminBody')}
      links={[
        { to: '/admin/students', labelKey: 'nav.students', icon: Users },
        { to: '/admin/evaluators', labelKey: 'nav.evaluators', icon: UserCog },
        { to: '/admin/tasks', labelKey: 'nav.tasks', icon: ClipboardList },
        {
          to: '/admin/fields',
          labelKey: 'nav.evaluationFields',
          icon: ListChecks,
        },
        {
          to: '/admin/assignments',
          labelKey: 'nav.assignments',
          icon: Shuffle,
        },
        {
          to: '/admin/periods',
          labelKey: 'nav.evaluationPeriods',
          icon: CalendarRange,
        },
        {
          to: '/admin/results',
          labelKey: 'nav.globalResults',
          icon: BarChart3,
        },
        {
          to: '/admin/publish',
          labelKey: 'nav.publishResults',
          icon: Send,
        },
      ]}
    />
  )
}
