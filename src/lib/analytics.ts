import type {
  EvaluationPeriod,
  EvaluationRecord,
  EvaluationStatus,
  Evaluator,
  Student,
  StudentLevel,
  Task,
} from '@/types'
import {
  getApplicableTasks,
  getEvaluationProgress,
  type EvaluationProgress,
} from '@/lib/evaluation'

export interface StudentResult {
  student: Student
  record?: EvaluationRecord
  tasks: Task[]
  progress: EvaluationProgress
  status: EvaluationStatus
}

export interface ResultRow {
  record: EvaluationRecord
  student: Student
  evaluator: Evaluator
  level?: StudentLevel
  period?: EvaluationPeriod
  tasks: Task[]
  progress: EvaluationProgress
  status: EvaluationStatus
}

export interface CompletionSummary {
  total: number
  completed: number
  notCompleted: number
  percent: number
}

export interface PerformanceGroup {
  key: string
  label: string
  average: number
  count: number
  completed: number
}

export interface TaskAverage {
  taskId: string
  name: string
  average: number
  count: number
}

export interface DistributionBucket {
  label: string
  count: number
}

export interface Performer {
  student: Student
  percent: number
  score: number
  maxScore: number
}

export interface TaskCompletionSummary {
  completed: number
  total: number
  percent: number
}

export function buildStudentResults(
  students: Student[],
  records: EvaluationRecord[],
  tasks: Task[],
  periodId: string,
): StudentResult[] {
  return students.map((student) => {
    const applicable = getApplicableTasks(tasks, student.levelId, periodId)
    const candidates = records.filter(
      (record) =>
        record.studentId === student.id && record.periodId === periodId,
    )

    let record: EvaluationRecord | undefined
    let progress = getEvaluationProgress(undefined, applicable)
    let bestRank = -1

    for (const candidate of candidates) {
      const candidateProgress = getEvaluationProgress(candidate, applicable)
      const rank =
        (candidateProgress.completed ? 100000 : 0) + candidateProgress.score
      if (rank > bestRank) {
        bestRank = rank
        record = candidate
        progress = candidateProgress
      }
    }

    return {
      student,
      record,
      tasks: applicable,
      progress,
      status: progress.completed ? 'completed' : 'not-completed',
    }
  })
}

export function buildResultRows(args: {
  records: EvaluationRecord[]
  students: Student[]
  evaluators: Evaluator[]
  levels: StudentLevel[]
  periods: EvaluationPeriod[]
  tasks: Task[]
}): ResultRow[] {
  const { records, students, evaluators, levels, periods, tasks } = args
  const rows: ResultRow[] = []

  for (const record of records) {
    const student = students.find((entry) => entry.id === record.studentId)
    const evaluator = evaluators.find((entry) => entry.id === record.evaluatorId)
    if (!student || !evaluator) continue

    const applicable = getApplicableTasks(tasks, record.levelId, record.periodId)
    const progress = getEvaluationProgress(record, applicable)

    rows.push({
      record,
      student,
      evaluator,
      level: levels.find((entry) => entry.id === record.levelId),
      period: periods.find((entry) => entry.id === record.periodId),
      tasks: applicable,
      progress,
      status: progress.completed ? 'completed' : 'not-completed',
    })
  }

  return rows.sort((a, b) =>
    b.record.updatedAt.localeCompare(a.record.updatedAt),
  )
}

export function summarizeCompletion(
  items: { progress: EvaluationProgress }[],
): CompletionSummary {
  const total = items.length
  const completed = items.filter((item) => item.progress.completed).length
  return {
    total,
    completed,
    notCompleted: total - completed,
    percent: total > 0 ? Math.round((completed / total) * 100) : 0,
  }
}

export function averageScore(
  items: { progress: EvaluationProgress }[],
): number | null {
  const evaluated = items.filter((item) => item.progress.filledFields > 0)
  if (evaluated.length === 0) return null
  const sum = evaluated.reduce((total, item) => total + item.progress.score, 0)
  return Math.round((sum / evaluated.length) * 10) / 10
}

export function averagePercent(
  items: { progress: EvaluationProgress }[],
): number | null {
  const evaluated = items.filter(
    (item) => item.progress.filledFields > 0 && item.progress.maxScore > 0,
  )
  if (evaluated.length === 0) return null
  const sum = evaluated.reduce(
    (total, item) =>
      total + (item.progress.score / item.progress.maxScore) * 100,
    0,
  )
  return Math.round((sum / evaluated.length) * 10) / 10
}

export function taskAverages(
  items: { progress: EvaluationProgress }[],
): TaskAverage[] {
  const map = new Map<string, { name: string; sum: number; count: number }>()

  for (const item of items) {
    for (const entry of item.progress.tasks) {
      if (entry.progress.filled === 0) continue
      const current = map.get(entry.task.id) ?? {
        name: entry.task.name,
        sum: 0,
        count: 0,
      }
      current.sum += entry.progress.score
      current.count += 1
      map.set(entry.task.id, current)
    }
  }

  return [...map.entries()].map(([taskId, value]) => ({
    taskId,
    name: value.name,
    average: Math.round((value.sum / value.count) * 10) / 10,
    count: value.count,
  }))
}

function groupPerformance(
  rows: ResultRow[],
  keyOf: (row: ResultRow) => { key: string; label: string },
): PerformanceGroup[] {
  const map = new Map<
    string,
    { label: string; score: number; max: number; count: number; completed: number }
  >()

  for (const row of rows) {
    if (row.progress.filledFields === 0 || row.progress.maxScore === 0) continue
    const { key, label } = keyOf(row)
    const current = map.get(key) ?? {
      label,
      score: 0,
      max: 0,
      count: 0,
      completed: 0,
    }
    current.score += row.progress.score
    current.max += row.progress.maxScore
    current.count += 1
    if (row.progress.completed) current.completed += 1
    map.set(key, current)
  }

  return [...map.entries()]
    .map(([key, value]) => ({
      key,
      label: value.label,
      average:
        value.max > 0
          ? Math.round((value.score / value.max) * 1000) / 10
          : 0,
      count: value.count,
      completed: value.completed,
    }))
    .sort((a, b) => b.average - a.average)
}

export function performanceByLevel(rows: ResultRow[]): PerformanceGroup[] {
  return groupPerformance(rows, (row) => ({
    key: row.level?.id ?? 'unknown',
    label: row.level?.name ?? '—',
  }))
}

export function performanceByEvaluator(rows: ResultRow[]): PerformanceGroup[] {
  return groupPerformance(rows, (row) => ({
    key: row.evaluator.id,
    label: row.evaluator.fullName,
  }))
}

export function scoreDistribution(
  items: { progress: EvaluationProgress }[],
): DistributionBucket[] {
  const labels = ['0–19%', '20–39%', '40–59%', '60–79%', '80–100%']
  const counts = [0, 0, 0, 0, 0]

  for (const item of items) {
    if (item.progress.filledFields === 0 || item.progress.maxScore === 0) {
      continue
    }
    const percent = (item.progress.score / item.progress.maxScore) * 100
    const index = Math.min(4, Math.floor(percent / 20))
    counts[index] += 1
  }

  return labels.map((label, index) => ({ label, count: counts[index] }))
}

export function rankPerformers(rows: ResultRow[]): Performer[] {
  const map = new Map<string, Performer>()

  for (const row of rows) {
    if (row.progress.filledFields === 0 || row.progress.maxScore === 0) continue
    const percent = (row.progress.score / row.progress.maxScore) * 100
    const existing = map.get(row.student.id)
    if (!existing || percent > existing.percent) {
      map.set(row.student.id, {
        student: row.student,
        percent,
        score: row.progress.score,
        maxScore: row.progress.maxScore,
      })
    }
  }

  return [...map.values()].sort((a, b) => b.percent - a.percent)
}

export function summarizeTaskCompletion(
  items: { progress: EvaluationProgress }[],
): TaskCompletionSummary {
  let completed = 0
  let total = 0

  for (const item of items) {
    for (const entry of item.progress.tasks) {
      total += 1
      if (entry.progress.complete) completed += 1
    }
  }

  return {
    completed,
    total,
    percent: total > 0 ? Math.round((completed / total) * 100) : 0,
  }
}

export function countUniqueStudents(
  rows: { student: Student; progress: EvaluationProgress }[],
): number {
  return new Set(
    rows
      .filter((row) => row.progress.filledFields > 0)
      .map((row) => row.student.id),
  ).size
}
