import type { EvaluationField } from '@/types'
import type { WorkSheet } from 'xlsx'
import type { ResultRow } from '@/lib/analytics'
import {
  averagePercent,
  averageScore,
  countUniqueStudents,
  performanceByEvaluator,
  performanceByLevel,
  scoreDistribution,
  summarizeCompletion,
  summarizeTaskCompletion,
  taskAverages,
} from '@/lib/analytics'
import i18n from '@/lib/i18n'

type XlsxModule = typeof import('xlsx')
type CellValue = string | number
type Translate = (key: string, options?: Record<string, unknown>) => string

export type ExportLanguage = 'en' | 'ar'

export interface ExcelExportOptions {
  rows: ResultRow[]
  fields: EvaluationField[]
  language: ExportLanguage
  title: string
  scope: string
  filters: string[]
  fileName: string
}

function safeSheetName(name: string): string {
  const cleaned = name.replace(/[:\\/?*\[\]]/g, ' ').trim()
  return (cleaned || 'Sheet').slice(0, 31)
}

function setWidths(ws: WorkSheet, widths: number[]): void {
  ws['!cols'] = widths.map((wch) => ({ wch }))
}

function setMergedTitleRows(
  ws: WorkSheet,
  rows: number,
  columns: number,
): void {
  ws['!merges'] = Array.from({ length: rows }, (_, row) => ({
    s: { r: row, c: 0 },
    e: { r: row, c: columns - 1 },
  }))
}

function setAutoFilter(
  XLSX: XlsxModule,
  ws: WorkSheet,
  headerRow: number,
  dataRows: number,
  columns: number,
): void {
  ws['!autofilter'] = {
    ref: XLSX.utils.encode_range({
      s: { r: headerRow, c: 0 },
      e: { r: headerRow + dataRows, c: columns - 1 },
    }),
  }
}

function percent(score: number, maxScore: number): number {
  if (maxScore <= 0) return 0
  return Math.round((score / maxScore) * 1000) / 10
}

function buildSummarySheet(
  XLSX: XlsxModule,
  options: ExcelExportOptions,
  t: Translate,
  exportDate: string,
): WorkSheet {
  const headers = [
    t('exports.student'),
    t('exports.studentId'),
    t('exports.level'),
    t('exports.evaluator'),
    t('exports.period'),
    t('exports.overallScore'),
    t('exports.maxScore'),
    t('exports.percent'),
    t('exports.status'),
    t('exports.lastUpdated'),
  ]

  const data = options.rows.map((row) => [
    row.student.fullName,
    row.student.studentId,
    row.level?.name ?? '—',
    row.evaluator.fullName,
    row.period?.name ?? '—',
    row.progress.score,
    row.progress.maxScore,
    percent(row.progress.score, row.progress.maxScore),
    t(
      row.progress.completed ? 'exports.completed' : 'exports.notCompleted',
    ),
    new Date(row.record.updatedAt).toLocaleString(options.language),
  ])

  const aoa: CellValue[][] = [
    [options.title],
    [`${t('exports.exportedAt')}: ${exportDate}`],
    [`${t('exports.scope')}: ${options.scope}`],
    [
      `${t('exports.filters')}: ${
        options.filters.length > 0
          ? options.filters.join(' · ')
          : t('exports.noFilters')
      }`,
    ],
    [],
    headers,
    ...data,
  ]

  const ws = XLSX.utils.aoa_to_sheet(aoa)
  setWidths(ws, [24, 14, 18, 22, 20, 14, 12, 10, 16, 20])
  setMergedTitleRows(ws, 4, headers.length)
  setAutoFilter(XLSX, ws, 5, data.length, headers.length)
  return ws
}

function buildTasksSheet(
  XLSX: XlsxModule,
  options: ExcelExportOptions,
  t: Translate,
  exportDate: string,
): WorkSheet {
  const headers = [
    t('exports.student'),
    t('exports.studentId'),
    t('exports.level'),
    t('exports.evaluator'),
    t('exports.period'),
    t('exports.task'),
    t('exports.taskScore'),
    t('exports.maxScore'),
    t('exports.percent'),
    t('exports.status'),
  ]

  const data: CellValue[][] = []
  for (const row of options.rows) {
    for (const entry of row.progress.tasks) {
      data.push([
        row.student.fullName,
        row.student.studentId,
        row.level?.name ?? '—',
        row.evaluator.fullName,
        row.period?.name ?? '—',
        entry.task.name,
        entry.progress.score,
        entry.progress.maxScore,
        percent(entry.progress.score, entry.progress.maxScore),
        t(entry.progress.complete ? 'exports.completed' : 'exports.notCompleted'),
      ])
    }
  }

  const aoa: CellValue[][] = [
    [t('exports.tasksTitle')],
    [`${t('exports.exportedAt')}: ${exportDate}`],
    [`${t('exports.scope')}: ${options.scope}`],
    [],
    headers,
    ...data,
  ]

  const ws = XLSX.utils.aoa_to_sheet(aoa)
  setWidths(ws, [24, 14, 18, 22, 20, 24, 12, 12, 10, 16])
  setMergedTitleRows(ws, 3, headers.length)
  setAutoFilter(XLSX, ws, 4, data.length, headers.length)
  return ws
}

function buildFieldsSheet(
  XLSX: XlsxModule,
  options: ExcelExportOptions,
  t: Translate,
  exportDate: string,
): WorkSheet {
  const fieldNames = new Map(
    options.fields.map((field) => [field.id, field.name]),
  )
  const headers = [
    t('exports.student'),
    t('exports.studentId'),
    t('exports.level'),
    t('exports.evaluator'),
    t('exports.period'),
    t('exports.task'),
    t('exports.field'),
    t('exports.score'),
    t('exports.maxScore'),
    t('exports.percent'),
  ]

  const data: CellValue[][] = []
  for (const row of options.rows) {
    for (const entry of row.progress.tasks) {
      for (const field of entry.task.fields) {
        const value = row.record.scores[entry.task.id]?.[field.fieldId]
        const score = typeof value === 'number' ? value : ''
        data.push([
          row.student.fullName,
          row.student.studentId,
          row.level?.name ?? '—',
          row.evaluator.fullName,
          row.period?.name ?? '—',
          entry.task.name,
          fieldNames.get(field.fieldId) ?? field.fieldId,
          score,
          field.maxScore,
          typeof score === 'number'
            ? percent(score, field.maxScore)
            : '',
        ])
      }
    }
  }

  const aoa: CellValue[][] = [
    [t('exports.fieldsTitle')],
    [`${t('exports.exportedAt')}: ${exportDate}`],
    [`${t('exports.scope')}: ${options.scope}`],
    [],
    headers,
    ...data,
  ]

  const ws = XLSX.utils.aoa_to_sheet(aoa)
  setWidths(ws, [24, 14, 18, 22, 20, 24, 24, 10, 12, 10])
  setMergedTitleRows(ws, 3, headers.length)
  setAutoFilter(XLSX, ws, 4, data.length, headers.length)
  return ws
}

function buildAnalyticsSheet(
  XLSX: XlsxModule,
  options: ExcelExportOptions,
  t: Translate,
  exportDate: string,
): WorkSheet {
  const completion = summarizeCompletion(options.rows)
  const taskCompletion = summarizeTaskCompletion(options.rows)
  const average = averageScore(options.rows)
  const avgPercent = averagePercent(options.rows)
  const levels = performanceByLevel(options.rows)
  const evaluators = performanceByEvaluator(options.rows)
  const tasks = taskAverages(options.rows)
  const distribution = scoreDistribution(options.rows)

  const aoa: CellValue[][] = [
    [t('exports.analyticsTitle')],
    [`${t('exports.exportedAt')}: ${exportDate}`],
    [`${t('exports.scope')}: ${options.scope}`],
    [],
    [t('exports.metric'), t('exports.value')],
    [t('exports.totalRecords'), completion.total],
    [t('exports.completedRecords'), completion.completed],
    [t('exports.notCompletedRecords'), completion.notCompleted],
    [t('exports.completionRate'), `${completion.percent}%`],
    [t('exports.uniqueStudents'), countUniqueStudents(options.rows)],
    [t('exports.averageScore'), average ?? 0],
    [t('exports.averagePercent'), `${avgPercent ?? 0}%`],
    [
      t('exports.taskCompletion'),
      `${taskCompletion.completed}/${taskCompletion.total} (${taskCompletion.percent}%)`,
    ],
    [],
    [t('exports.levelPerformance')],
    [t('exports.level'), t('exports.averagePercent'), t('exports.evaluations'), t('exports.completed')],
    ...levels.map((level) => [
      level.label,
      `${level.average}%`,
      level.count,
      level.completed,
    ]),
    [],
    [t('exports.evaluatorPerformance')],
    [t('exports.evaluator'), t('exports.averagePercent'), t('exports.evaluations'), t('exports.completed')],
    ...evaluators.map((evaluator) => [
      evaluator.label,
      `${evaluator.average}%`,
      evaluator.count,
      evaluator.completed,
    ]),
    [],
    [t('exports.taskAverages')],
    [t('exports.task'), t('exports.averageScore'), t('exports.count')],
    ...tasks.map((task) => [task.name, task.average, task.count]),
    [],
    [t('exports.scoreDistribution')],
    [t('exports.range'), t('exports.count')],
    ...distribution.map((bucket) => [bucket.label, bucket.count]),
  ]

  const ws = XLSX.utils.aoa_to_sheet(aoa)
  setWidths(ws, [30, 18, 16, 14])
  setMergedTitleRows(ws, 3, 4)
  return ws
}

export async function exportResultsToExcel(
  options: ExcelExportOptions,
): Promise<void> {
  const XLSX = await import('xlsx')
  const t: Translate = (key, values) =>
    String(i18n.t(key, { lng: options.language, ...values }))
  const exportDate = new Date().toLocaleString(options.language)

  const wb = XLSX.utils.book_new()
  wb.Props = {
    Title: options.title,
    Subject: options.scope,
    Author: t('exports.author'),
    CreatedDate: new Date(),
  }
  wb.Workbook = { Views: [{ RTL: options.language === 'ar' }] }

  XLSX.utils.book_append_sheet(
    wb,
    buildSummarySheet(XLSX, options, t, exportDate),
    safeSheetName(t('exports.sheetSummary')),
  )
  XLSX.utils.book_append_sheet(
    wb,
    buildTasksSheet(XLSX, options, t, exportDate),
    safeSheetName(t('exports.sheetTasks')),
  )
  XLSX.utils.book_append_sheet(
    wb,
    buildFieldsSheet(XLSX, options, t, exportDate),
    safeSheetName(t('exports.sheetFields')),
  )
  XLSX.utils.book_append_sheet(
    wb,
    buildAnalyticsSheet(XLSX, options, t, exportDate),
    safeSheetName(t('exports.sheetAnalytics')),
  )

  XLSX.writeFile(wb, options.fileName)
}
