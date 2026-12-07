import type { EvaluatorAssignment, Role, Student } from '@/types'

/** Role capabilities mirrored in the UI; the RPC layer is authoritative. */
export const can = {
  manageStudents: (role: Role) => role === 'admin',
  manageEvaluators: (role: Role) => role === 'admin',
  manageLevels: (role: Role) => role === 'admin',
  manageAssignments: (role: Role) => role === 'admin',
  evaluate: (role: Role) => role === 'evaluator' || role === 'admin',
  viewGlobalResults: (role: Role) => role === 'admin',
  viewOwnResults: (role: Role) => role === 'evaluator' || role === 'student',
}

/**
 * Students an evaluator may access. Mode "all" exposes every active
 * student; mode "assigned" exposes active students in assigned levels or
 * explicitly assigned. Inactive students are always excluded from new work.
 */
export function getAccessibleStudents(
  evaluatorId: string,
  students: Student[],
  assignments: EvaluatorAssignment[],
): Student[] {
  const assignment = assignments.find((a) => a.evaluatorId === evaluatorId)
  const active = students.filter((s) => s.status === 'active')
  if (!assignment) return []
  if (assignment.mode === 'all') return active

  const levelIds = new Set(assignment.levelIds)
  const studentIds = new Set(assignment.studentIds)
  return active.filter(
    (s) => levelIds.has(s.levelId) || studentIds.has(s.id),
  )
}

export function canEvaluatorAccessStudent(
  evaluatorId: string,
  studentId: string,
  students: Student[],
  assignments: EvaluatorAssignment[],
): boolean {
  return getAccessibleStudents(evaluatorId, students, assignments).some(
    (s) => s.id === studentId,
  )
}
