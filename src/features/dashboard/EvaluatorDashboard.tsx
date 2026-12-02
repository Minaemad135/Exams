import { useTranslation } from 'react-i18next'
import { ClipboardCheck, FileBarChart, Users } from 'lucide-react'
import { WelcomePanel } from '@/components/dashboard/WelcomePanel'

export function EvaluatorDashboard() {
  const { t } = useTranslation()

  return (
    <WelcomePanel
      title={t('dashboard.evaluatorTitle')}
      body={t('dashboard.evaluatorBody')}
      links={[
        { to: '/evaluator/students', labelKey: 'nav.students', icon: Users },
        {
          to: '/evaluator/evaluation',
          labelKey: 'nav.evaluation',
          icon: ClipboardCheck,
        },
        {
          to: '/evaluator/results',
          labelKey: 'nav.myResults',
          icon: FileBarChart,
        },
      ]}
    />
  )
}
