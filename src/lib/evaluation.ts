import type {
  EvaluationRecord,
  EvaluationStatus,
  Task,
} from '@/types'

export interface StudentEvalSummary {
  status: EvaluationStatus
  score: number | null
}

/**
 * Summarises a student's evaluation. Until evaluation data exists this
 * returns "not-completed" with no score, so the students page filters and
 * sorting remain functional placeholders.
 */
export function getStudentEvalSummary(
  studentId: string,
  evaluations: EvaluationRecord[],
): StudentEvalSummary {
  const records = evaluations.filter((e) => e.studentId === studentId)
  if (records.length === 0) {
    return { status: 'not-completed', score: null }
  }

  const latest = [...records].sort((a, b) =>
    a.updatedAt < b.updatedAt ? 1 : -1,
  )[0]

  const values = Object.values(latest.scores).flatMap((task) =>
    Object.values(task),
  )
  const numeric = values.filter((v): v is number => typeof v === 'number')
  const score = numeric.length
    ? numeric.reduce((sum, v) => sum + v, 0)
    : null

  const completed = records.some((r) => r.submitted)
  return {
    status: completed ? 'completed' : 'not-completed',
    score,
  }
}

/** Active tasks for a student's level within an evaluation period. */
export function getApplicableTasks(
  tasks: Task[],
  levelId: string,
  periodId: string,
): Task[] {
  return tasks.filter(
    (task) =>
      task.status === 'active' &&
      task.periodId === periodId &&
      (task.type === 'common' || task.levelIds.includes(levelId)),
  )
}

export function findEvaluationRecord(
  evaluations: EvaluationRecord[],
  evaluatorId: string,
  studentId: string,
  periodId: string,
): EvaluationRecord | undefined {
  return evaluations.find(
    (record) =>
      record.evaluatorId === evaluatorId &&
      record.studentId === studentId &&
      record.periodId === periodId,
  )
}

export interface TaskProgress {
  filled: number
  total: number
  complete: boolean
  score: number
  maxScore: number
}

export function getTaskProgress(
  record: EvaluationRecord | undefined,
  task: Task,
): TaskProgress {
  let filled = 0
  let score = 0
  let maxScore = 0

  for (const field of task.fields) {
    maxScore += field.maxScore
    const value = record?.scores[task.id]?.[field.fieldId]
    if (typeof value === 'number') {
      filled += 1
      score += value
    }
  }

  return {
    filled,
    total: task.fields.length,
    complete: task.fields.length > 0 && filled === task.fields.length,
    score,
    maxScore,
  }
}

export interface EvaluationProgress {
  tasks: { task: Task; progress: TaskProgress }[]
  completedTasks: number
  incompleteTasks: number
  totalTasks: number
  filledFields: number
  totalFields: number
  score: number
  maxScore: number
  allComplete: boolean
  submitted: boolean
  completed: boolean
  percent: number
}

export function getEvaluationProgress(
  record: EvaluationRecord | undefined,
  tasks: Task[],
): EvaluationProgress {
  const rows = tasks.map((task) => ({
    task,
    progress: getTaskProgress(record, task),
  }))

  let completedTasks = 0
  let filledFields = 0
  let totalFields = 0
  let score = 0
  let maxScore = 0

  for (const row of rows) {
    if (row.progress.complete) completedTasks += 1
    filledFields += row.progress.filled
    totalFields += row.progress.total
    score += row.progress.score
    maxScore += row.progress.maxScore
  }

  const totalTasks = tasks.length
  const allComplete = totalTasks > 0 && completedTasks === totalTasks
  const submitted = Boolean(record?.submitted)
  const percent =
    totalFields > 0 ? Math.round((filledFields / totalFields) * 100) : 0

  return {
    tasks: rows,
    completedTasks,
    incompleteTasks: totalTasks - completedTasks,
    totalTasks,
    filledFields,
    totalFields,
    score,
    maxScore,
    allComplete,
    submitted,
    completed: submitted && allComplete,
    percent,
  }
}

export function formatEvaluationStatus(
  progress: EvaluationProgress,
): EvaluationStatus {
  return progress.completed ? 'completed' : 'not-completed'
}
