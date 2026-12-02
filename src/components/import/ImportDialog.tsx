import { useEffect, useMemo, useRef, useState } from 'react'
import { FileSpreadsheet, UploadCloud } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Select'
import { Badge } from '@/components/ui/Badge'
import { cn } from '@/lib/cn'

export interface ImportField {
  key: string
  labelKey: string
  required?: boolean
  aliases?: string[]
}

export interface ImportValidationRow {
  values: Record<string, string>
  errors: string[]
}

interface ImportDialogProps {
  open: boolean
  onClose: () => void
  titleKey: string
  fields: ImportField[]
  validate: (rows: Record<string, string>[]) => ImportValidationRow[]
  onConfirm: (
    validRows: Record<string, string>[],
  ) => { added: number; failed: number } | Promise<{ added: number; failed: number }>
  noteKey?: string
}

type Step = 'upload' | 'map' | 'preview' | 'report'

const UNMAPPED = '__unmapped__'

export function ImportDialog({
  open,
  onClose,
  titleKey,
  fields,
  validate,
  onConfirm,
  noteKey,
}: ImportDialogProps) {
  const { t } = useTranslation()
  const inputRef = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState<Step>('upload')
  const [fileName, setFileName] = useState('')
  const [headers, setHeaders] = useState<string[]>([])
  const [rawRows, setRawRows] = useState<Record<string, unknown>[]>([])
  const [mapping, setMapping] = useState<Record<string, string>>({})
  const [parseError, setParseError] = useState<string | null>(null)
  const [report, setReport] = useState<{ added: number; failed: number } | null>(
    null,
  )
  const [busy, setBusy] = useState(false)

  const reset = () => {
    setStep('upload')
    setFileName('')
    setHeaders([])
    setRawRows([])
    setMapping({})
    setParseError(null)
    setReport(null)
    setBusy(false)
    if (inputRef.current) inputRef.current.value = ''
  }

  useEffect(() => {
    if (!open) reset()
  }, [open])

  const mappedRows = useMemo(() => {
    return rawRows.map((raw) => {
      const values: Record<string, string> = {}
      for (const field of fields) {
        const source = mapping[field.key]
        if (!source || source === UNMAPPED) {
          values[field.key] = ''
        } else {
          values[field.key] = String(raw[source] ?? '').trim()
        }
      }
      return values
    })
  }, [rawRows, mapping, fields])

  const validationRows = useMemo(() => {
    if (step !== 'preview') return []
    return validate(mappedRows)
  }, [step, mappedRows, validate])

  const validRows = validationRows.filter((r) => r.errors.length === 0)
  const invalidCount = validationRows.length - validRows.length

  const handleFile = async (file: File) => {
    setParseError(null)
    try {
      const XLSX = await import('xlsx')
      const buffer = await file.arrayBuffer()
      const workbook = XLSX.read(buffer, { type: 'array' })
      const sheetName = workbook.SheetNames[0]
      if (!sheetName) throw new Error('empty')
      const sheet = workbook.Sheets[sheetName]
      const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
        defval: '',
        raw: false,
      })
      if (json.length === 0) throw new Error('empty')
      const detected = Object.keys(json[0])
      if (detected.length === 0) throw new Error('empty')

      const auto: Record<string, string> = {}
      for (const field of fields) {
        const candidates = [
          field.key,
          t(field.labelKey),
          ...(field.aliases ?? []),
        ].map((v) => v.trim().toLowerCase())
        const match = detected.find((h) =>
          candidates.includes(h.trim().toLowerCase()),
        )
        auto[field.key] = match ?? UNMAPPED
      }

      setFileName(file.name)
      setHeaders(detected)
      setRawRows(json)
      setMapping(auto)
      setStep('map')
    } catch {
      setParseError(t('import.parseError'))
    }
  }

  const requiredMapped = fields
    .filter((f) => f.required)
    .every((f) => mapping[f.key] && mapping[f.key] !== UNMAPPED)

  const handleConfirm = async () => {
    setBusy(true)
    try {
      const result = await onConfirm(validRows.map((r) => r.values))
      setReport(result)
      setStep('report')
    } finally {
      setBusy(false)
    }
  }

  const title = t(titleKey)

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="xl"
      footer={
        step === 'map' ? (
          <>
            <Button variant="outline" onClick={() => setStep('upload')}>
              {t('import.back')}
            </Button>
            <Button disabled={!requiredMapped} onClick={() => setStep('preview')}>
              {t('import.next')}
            </Button>
          </>
        ) : step === 'preview' ? (
          <>
            <Button variant="outline" onClick={() => setStep('map')}>
              {t('import.back')}
            </Button>
            <Button
              disabled={validRows.length === 0 || busy}
              onClick={handleConfirm}
            >
              {t('import.importValid')} ({validRows.length})
            </Button>
          </>
        ) : step === 'report' ? (
          <Button onClick={onClose}>{t('import.done')}</Button>
        ) : undefined
      }
    >
      {step === 'upload' && (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex w-full flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-bg-subtle/50 px-6 py-12 text-center transition-colors hover:border-primary/50"
          >
            <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <UploadCloud className="h-6 w-6" />
            </span>
            <span className="text-sm font-medium text-text">
              {t('import.chooseFile')}
            </span>
            <span className="mt-1 text-xs text-text-muted">
              {t('import.supported')}
            </span>
          </button>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void handleFile(file)
            }}
          />
          {parseError && (
            <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
              {parseError}
            </p>
          )}
          {noteKey && (
            <p className="rounded-xl border border-border bg-bg-subtle/60 px-3 py-2 text-xs text-text-muted">
              {t(noteKey)}
            </p>
          )}
        </div>
      )}

      {step === 'map' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm text-text-muted">
            <FileSpreadsheet className="h-4 w-4" />
            <span className="truncate">{fileName}</span>
            <Badge tone="neutral">{rawRows.length} {t('import.rows')}</Badge>
          </div>
          <p className="text-sm text-text-muted">{t('import.mapHint')}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map((field) => (
              <div key={field.key} className="space-y-1.5">
                <label className="text-sm font-medium text-text">
                  {t(field.labelKey)}
                  {field.required && (
                    <span className="text-danger"> *</span>
                  )}
                </label>
                <Select
                  value={mapping[field.key] ?? UNMAPPED}
                  onChange={(e) =>
                    setMapping((prev) => ({
                      ...prev,
                      [field.key]: e.target.value,
                    }))
                  }
                >
                  <option value={UNMAPPED}>{t('import.notMapped')}</option>
                  {headers.map((header) => (
                    <option key={header} value={header}>
                      {header}
                    </option>
                  ))}
                </Select>
              </div>
            ))}
          </div>
        </div>
      )}

      {step === 'preview' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Badge tone="success">
              {t('import.valid')}: {validRows.length}
            </Badge>
            <Badge tone={invalidCount ? 'danger' : 'neutral'}>
              {t('import.invalid')}: {invalidCount}
            </Badge>
          </div>
          <div className="scrollbar-thin overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-muted/50 text-text-muted">
                <tr>
                  <th className="px-3 py-2 text-start font-medium">#</th>
                  {fields.map((f) => (
                    <th key={f.key} className="px-3 py-2 text-start font-medium">
                      {t(f.labelKey)}
                    </th>
                  ))}
                  <th className="px-3 py-2 text-start font-medium">
                    {t('import.status')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {validationRows.map((row, index) => {
                  const ok = row.errors.length === 0
                  return (
                    <tr
                      key={index}
                      className={cn(
                        'border-t border-border',
                        !ok && 'bg-danger/5',
                      )}
                    >
                      <td className="px-3 py-2 text-text-muted">{index + 1}</td>
                      {fields.map((f) => (
                        <td key={f.key} className="px-3 py-2 text-text">
                          {row.values[f.key] || (
                            <span className="text-text-muted">—</span>
                          )}
                        </td>
                      ))}
                      <td className="px-3 py-2">
                        {ok ? (
                          <Badge tone="success">{t('import.valid')}</Badge>
                        ) : (
                          <div className="space-y-0.5">
                            <Badge tone="danger">{t('import.invalid')}</Badge>
                            <p className="text-xs text-danger">
                              {row.errors.join(' · ')}
                            </p>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {step === 'report' && report && (
        <div className="space-y-4 py-4 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-success/15 text-success">
            <UploadCloud className="h-7 w-7" />
          </span>
          <div className="flex items-center justify-center gap-3">
            <Badge tone="success">
              {t('import.added')}: {report.added}
            </Badge>
            <Badge tone={report.failed ? 'danger' : 'neutral'}>
              {t('import.failed')}: {report.failed}
            </Badge>
          </div>
        </div>
      )}
    </Modal>
  )
}
