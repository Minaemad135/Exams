import type { LucideIcon } from 'lucide-react'
import { Construction } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState } from '@/components/ui/EmptyState'
import { Badge } from '@/components/ui/Badge'

interface PlaceholderPageProps {
  titleKey: string
  descriptionKey: string
  icon?: LucideIcon
}

export function PlaceholderPage({
  titleKey,
  descriptionKey,
  icon = Construction,
}: PlaceholderPageProps) {
  const { t } = useTranslation()

  return (
    <div className="space-y-6">
      <PageHeader
        title={t(titleKey)}
        description={t(descriptionKey)}
        badge={<Badge tone="warning">{t('common.comingSoon')}</Badge>}
      />
      <EmptyState
        icon={icon}
        title={t('placeholder.title')}
        body={t('placeholder.body')}
      />
    </div>
  )
}
