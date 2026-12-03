import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Card, CardBody } from '@/components/ui/Card'
import { cn } from '@/lib/cn'

type StatTone = 'primary' | 'secondary' | 'success' | 'warning' | 'neutral'

const statTones: Record<StatTone, string> = {
  primary: 'bg-primary/10 text-primary',
  secondary: 'bg-secondary/15 text-secondary',
  success: 'bg-success/15 text-success',
  warning: 'bg-warning/15 text-warning',
  neutral: 'bg-muted text-text-muted',
}

interface StatCardProps {
  label: string
  value: ReactNode
  hint?: string
  icon?: LucideIcon
  tone?: StatTone
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'primary',
}: StatCardProps) {
  return (
    <Card>
      <CardBody className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-text-muted">{label}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-text">
            {value}
          </p>
          {hint && <p className="mt-1 text-xs text-text-muted">{hint}</p>}
        </div>
        {Icon && (
          <span
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
              statTones[tone],
            )}
          >
            <Icon className="h-5 w-5" />
          </span>
        )}
      </CardBody>
    </Card>
  )
}

export interface BarListItem {
  key: string
  label: string
  value: number
  caption?: string
}

interface BarListProps {
  items: BarListItem[]
  max?: number
  suffix?: string
  emptyLabel?: string
}

export function BarList({
  items,
  max,
  suffix = '',
  emptyLabel = '—',
}: BarListProps) {
  if (items.length === 0) {
    return <p className="text-sm text-text-muted">{emptyLabel}</p>
  }

  const ceiling = max ?? Math.max(...items.map((item) => item.value), 1)

  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div key={item.key} className="space-y-1">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="truncate text-text">{item.label}</span>
            <span className="shrink-0 font-medium text-text">
              {item.value}
              {suffix}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{
                width: `${Math.min(100, (item.value / ceiling) * 100)}%`,
              }}
            />
          </div>
          {item.caption && (
            <p className="text-xs text-text-muted">{item.caption}</p>
          )}
        </div>
      ))}
    </div>
  )
}

interface DonutChartProps {
  percent: number
  label: string
  caption?: string
}

export function DonutChart({ percent, label, caption }: DonutChartProps) {
  const radius = 42
  const circumference = 2 * Math.PI * radius
  const clamped = Math.max(0, Math.min(100, percent))

  return (
    <div className="flex items-center gap-4">
      <div className="relative h-28 w-28 shrink-0">
        <svg viewBox="0 0 100 100" className="h-28 w-28 -rotate-90">
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            strokeWidth="10"
            className="text-muted"
            stroke="currentColor"
          />
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${(clamped / 100) * circumference} ${circumference}`}
            className="text-primary"
            stroke="currentColor"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-lg font-semibold text-text">
          {clamped}%
        </span>
      </div>
      <div>
        <p className="text-sm font-medium text-text">{label}</p>
        {caption && <p className="mt-1 text-xs text-text-muted">{caption}</p>}
      </div>
    </div>
  )
}

interface DistributionBarsProps {
  buckets: { label: string; count: number }[]
}

export function DistributionBars({ buckets }: DistributionBarsProps) {
  const max = Math.max(...buckets.map((bucket) => bucket.count), 1)

  return (
    <div className="flex items-end gap-2">
      {buckets.map((bucket) => (
        <div key={bucket.label} className="flex flex-1 flex-col items-center gap-1">
          <span className="text-xs font-medium text-text">{bucket.count}</span>
          <div className="flex h-32 w-full items-end">
            <div
              className="w-full rounded-t-md bg-primary/80"
              style={{
                height:
                  bucket.count === 0
                    ? '0%'
                    : `${Math.max(6, (bucket.count / max) * 100)}%`,
              }}
            />
          </div>
          <span className="text-center text-[10px] leading-tight text-text-muted">
            {bucket.label}
          </span>
        </div>
      ))}
    </div>
  )
}
