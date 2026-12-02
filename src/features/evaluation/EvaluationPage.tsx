import { ClipboardCheck } from 'lucide-react'
import { PlaceholderPage } from '@/components/layout/PlaceholderPage'

export function EvaluationPage() {
  return (
    <PlaceholderPage
      titleKey="nav.evaluation"
      descriptionKey="pages.evaluation"
      icon={ClipboardCheck}
    />
  )
}
