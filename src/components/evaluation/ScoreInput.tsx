import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Input } from '@/components/ui/Input'

function isValidScore(draft: string, max: number): boolean {
  if (!/^\d+$/.test(draft)) return false
  const value = Number(draft)
  return Number.isInteger(value) && value >= 0 && value <= max
}

export interface ScoreInputProps {
  value: number | null
  max: number
  label: string
  onCommit: (value: number | null) => void
}

export function ScoreInput({ value, max, label, onCommit }: ScoreInputProps) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(value === null ? '' : String(value))
  const [focused, setFocused] = useState(false)

  useEffect(() => {
    if (!focused) {
      setDraft(value === null ? '' : String(value))
    }
  }, [value, focused])

  const invalid = draft !== '' && !isValidScore(draft, max)

  return (
    <div className="flex items-center gap-2">
      <Input
        type="number"
        inputMode="numeric"
        min={0}
        max={max}
        step={1}
        value={draft}
        aria-label={label}
        onChange={(event) => {
          if (event.target.validity.badInput) {
            setDraft(value === null ? '' : String(value))
            return
          }
          const next = event.target.value
          setDraft(next)
          if (next === '') {
            onCommit(null)
          } else if (isValidScore(next, max)) {
            onCommit(Number(next))
          }
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false)
          if (invalid) setDraft(value === null ? '' : String(value))
        }}
        className={`w-24 text-center ${invalid ? 'border-danger' : ''}`}
      />
      <span className="text-sm text-text-muted">/ {max}</span>
      <span className="sr-only">{t('evaluation.scoreHint')}</span>
    </div>
  )
}
