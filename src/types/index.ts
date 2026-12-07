export type Role = 'admin' | 'evaluator' | 'student'

export type AccountStatus = 'active' | 'inactive'

export interface StudentLevel {
  id: string
  name: string
}

export interface Student {
  id: string
  studentId: string
  username: string
  fullName: string
  levelId: string
  status: AccountStatus
  createdAt: string
}

export interface Evaluator {
  id: string
  username: string
  fullName: string
  status: AccountStatus
  passwordHash?: string
  createdAt: string
}

export interface AdminAccount {
  id: string
  username: string
  fullName: string
}

export type AccessMode = 'all' | 'assigned'

export interface EvaluatorAssignment {
  evaluatorId: string
  mode: AccessMode
  levelIds: string[]
  studentIds: string[]
}

export interface EvaluationField {
  id: string
  name: string
  defaultMaxScore: number
  description?: string
  createdAt: string
}

export type TaskType = 'common' | 'level'

export interface TaskFieldConfig {
  fieldId: string
  maxScore: number
}

export interface Task {
  id: string
  name: string
  description?: string
  type: TaskType
  levelIds: string[]
  periodId: string
  status: AccountStatus
  fields: TaskFieldConfig[]
  createdAt: string
}

export type PeriodStatus = 'active' | 'closed'

export interface EvaluationPeriod {
  id: string
  name: string
  startDate?: string
  endDate?: string
  status: PeriodStatus
  published: boolean
  createdAt: string
}

export type EvaluationStatus = 'completed' | 'not-completed'

export interface PublishedTaskResult {
  taskId: string
  name: string
  score: number
  maxScore: number
  completed: boolean
}

export interface PublishedStudentResult {
  studentId: string
  levelId: string
  overallScore: number
  maxScore: number
  completed: boolean
  tasks: PublishedTaskResult[]
}

export interface LevelPublication {
  id: string
  periodId: string
  levelId: string
  publishedAt: string
  publishedBy: string
  entries: PublishedStudentResult[]
}

export interface EvaluationRecord {
  id: string
  evaluatorId: string
  studentId: string
  periodId: string
  levelId: string
  scores: Record<string, Record<string, number | null>>
  submitted: boolean
  updatedAt: string
}

/** The authenticated identity used across the app. */
export interface SessionUser {
  id: string
  role: Role
  username: string
  fullName: string
  studentId?: string
  levelId?: string
}

export interface LocaleStrings {
  [key: string]: string | LocaleStrings
}
