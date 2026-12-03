import type {
  EvaluationPeriod,
  LevelPublication,
  PublishedStudentResult,
} from '@/types'

export interface StudentPublishedResult {
  publication: LevelPublication
  entry: PublishedStudentResult
  period: EvaluationPeriod
}

function periodKey(period: EvaluationPeriod): string {
  return period.startDate ?? period.createdAt
}

export function getLatestPublishedResult(
  publications: LevelPublication[],
  periods: EvaluationPeriod[],
  studentId: string,
): StudentPublishedResult | undefined {
  const candidates = publications
    .map((publication) => {
      const entry = publication.entries.find(
        (item) => item.studentId === studentId,
      )
      const period = periods.find((item) => item.id === publication.periodId)
      return entry && period ? { publication, entry, period } : undefined
    })
    .filter((item): item is StudentPublishedResult => Boolean(item))

  if (candidates.length === 0) return undefined

  return candidates.sort((a, b) => {
    const periodOrder = periodKey(b.period).localeCompare(periodKey(a.period))
    if (periodOrder !== 0) return periodOrder
    return b.publication.publishedAt.localeCompare(a.publication.publishedAt)
  })[0]
}
