import { Languages } from 'lucide-react'
import { useUiStore } from '@/store/uiStore'
import { cn } from '@/lib/cn'

export function LanguageToggle({ className }: { className?: string }) {
  const language = useUiStore((s) => s.language)
  const setLanguage = useUiStore((s) => s.setLanguage)
  const next = language === 'en' ? 'ar' : 'en'

  return (
    <button
      type="button"
      onClick={() => setLanguage(next)}
      aria-label={next === 'ar' ? 'العربية' : 'English'}
      title={next === 'ar' ? 'العربية' : 'English'}
      className={cn(
        'inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-medium text-text transition-colors hover:bg-muted/60',
        className,
      )}
    >
      <Languages className="h-4 w-4" />
      <span>{next === 'ar' ? 'العربية' : 'EN'}</span>
    </button>
  )
}
