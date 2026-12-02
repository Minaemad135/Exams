import { FileBarChart } from 'lucide-react'
import { PlaceholderPage } from '@/components/layout/PlaceholderPage'

export function MyResultsPage() {
  return (
    <PlaceholderPage
      titleKey="nav.myResults"
      descriptionKey="pages.myResults"
      icon={FileBarChart}
    />
  )
}
