import type { EvaluationRecord, EvaluationStatus } from '@/types'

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
