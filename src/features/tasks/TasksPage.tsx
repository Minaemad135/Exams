import { ClipboardList } from 'lucide-react'
import { PlaceholderPage } from '@/components/layout/PlaceholderPage'

export function TasksPage() {
  return (
    <PlaceholderPage
      titleKey="nav.tasks"
      descriptionKey="pages.tasks"
      icon={ClipboardList}
    />
  )
}
