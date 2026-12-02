import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Info } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { PageHeader } from '@/components/ui/PageHeader'
import { Card, CardBody } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'

export interface QuickLink {
  to: string
  labelKey: string
  icon: LucideIcon
}

interface WelcomePanelProps {
  title: string
  body: string
  links: QuickLink[]
}

export function WelcomePanel({ title, body, links }: WelcomePanelProps) {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={body}
        badge={<Badge tone="primary">{t('common.demoBadge')}</Badge>}
      />

      <Card>
        <CardBody className="flex items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Info className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-medium text-text">
              {t('common.welcome')}, {user?.fullName}
            </p>
            <p className="mt-1 text-sm text-text-muted">
              {t('dashboard.foundationNote')}
            </p>
          </div>
        </CardBody>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {links.map(({ to, labelKey, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="group rounded-2xl border border-border bg-surface p-5 shadow-card transition-colors hover:border-primary/40 hover:bg-bg-subtle/60"
          >
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="h-5 w-5" />
              </span>
              <ArrowRight className="h-4 w-4 text-text-muted transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
            </div>
            <p className="mt-4 text-sm font-semibold text-text">
              {t(labelKey)}
            </p>
          </Link>
        ))}
      </div>
    </div>
  )
}
