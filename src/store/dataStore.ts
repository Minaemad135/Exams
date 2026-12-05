import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  AccountStatus,
  Evaluator,
  EvaluatorAssignment,
  EvaluationField,
  EvaluationPeriod,
  EvaluationRecord,
  LevelPublication,
  PublishedStudentResult,
  Student,
  StudentLevel,
  Task,
  TaskFieldConfig,
  TaskType,
} from '@/types'
import {
  ADMIN_ACCOUNT,
  SEED_ASSIGNMENTS,
  SEED_EVALUATIONS,
  SEED_EVALUATORS,
  SEED_FIELDS,
  SEED_LEVELS,
  SEED_PERIODS,
  SEED_PUBLICATIONS,
  SEED_STUDENTS,
  SEED_TASKS,
} from '@/data/seed'
import {
  generateUsername,
  isStudentIdTaken,
  isUsernameTaken,
} from '@/lib/students'
import { sha256 } from '@/lib/hash'
import {
  getApplicableTasks,
  getEvaluationProgress,
} from '@/lib/evaluation'

export type StoreError =
  | 'required'
  | 'duplicateStudentId'
  | 'duplicateUsername'
  | 'duplicateLevel'
  | 'duplicateFieldName'
  | 'duplicateField'
  | 'levelInUse'
  | 'fieldInUse'
  | 'taskInUse'
  | 'taskPeriodLocked'
  | 'taskLocked'
  | 'periodInUse'
  | 'periodClosed'
  | 'noStudents'
  | 'invalidDateRange'
  | 'hasEvaluations'
  | 'fieldsMustTotalTen'
  | 'invalidMaxScore'
  | 'invalidScore'
  | 'invalidTask'
  | 'incompleteEvaluation'
  | 'notFound'

export interface StudentInput {
  fullName: string
  studentId: string
  username: string
  levelId: string
  status: AccountStatus
}

export interface EvaluatorInput {
  fullName: string
  username: string
  status: AccountStatus
}

export interface FieldInput {
  name: string
  defaultMaxScore: number
  description?: string
}

export interface TaskInput {
  name: string
  description?: string
  type: TaskType
  levelIds: string[]
  periodId: string
  status: AccountStatus
  fields: TaskFieldConfig[]
}

export interface PeriodInput {
  name: string
  startDate?: string
  endDate?: string
}

export interface ScoreInput {
  evaluatorId: string
  studentId: string
  periodId: string
  taskId: string
  fieldId: string
  value: number | null
}

export type Fail = { ok: false; error: StoreError; field?: string }
export type Result = { ok: true } | Fail
export type ResultWith<T> = { ok: true; data: T } | Fail

interface DataState {
  levels: StudentLevel[]
  students: Student[]
  evaluators: Evaluator[]
  assignments: EvaluatorAssignment[]
  evaluations: EvaluationRecord[]
  fields: EvaluationField[]
  tasks: Task[]
  periods: EvaluationPeriod[]
  publications: LevelPublication[]

  addLevel: (name: string) => ResultWith<StudentLevel>
  updateLevel: (id: string, name: string) => Result
  deleteLevel: (id: string) => Result

  addStudent: (input: StudentInput) => ResultWith<Student>
  updateStudent: (id: string, input: StudentInput) => Result
  setStudentStatus: (id: string, status: AccountStatus) => void

  addEvaluator: (
    input: EvaluatorInput,
    password: string,
  ) => Promise<ResultWith<Evaluator>>
  updateEvaluator: (id: string, input: EvaluatorInput) => Result
  resetEvaluatorPassword: (id: string, password: string) => Promise<Result>
  setEvaluatorStatus: (id: string, status: AccountStatus) => void
  deleteEvaluator: (id: string) => Result

  setAssignment: (
    evaluatorId: string,
    assignment: Omit<EvaluatorAssignment, 'evaluatorId'>,
  ) => void

  addField: (input: FieldInput) => ResultWith<EvaluationField>
  updateField: (id: string, input: FieldInput) => Result
  deleteField: (id: string) => Result

  addTask: (input: TaskInput) => ResultWith<Task>
  updateTask: (id: string, input: TaskInput) => Result
  deleteTask: (id: string) => Result
  setTaskStatus: (id: string, status: AccountStatus) => Result

  addPeriod: (input: PeriodInput) => ResultWith<EvaluationPeriod>
  updatePeriod: (id: string, input: PeriodInput) => Result
  deletePeriod: (id: string) => Result
  activatePeriod: (id: string) => Result
  closePeriod: (id: string) => Result
  duplicatePeriod: (id: string) => ResultWith<EvaluationPeriod>

  publishLevel: (input: {
    periodId: string
    levelId: string
    sources: Record<string, string | undefined>
    publishedBy: string
  }) => ResultWith<LevelPublication>
  unpublishLevel: (periodId: string, levelId: string) => Result

  saveScore: (
    input: ScoreInput,
    options?: { allowClosed?: boolean },
  ) => Result
  submitEvaluation: (
    evaluatorId: string,
    studentId: string,
    periodId: string,
    options?: { allowClosed?: boolean },
  ) => Result

  resetData: () => void
}

const uid = () => crypto.randomUUID()

const initialData = {
  levels: SEED_LEVELS,
  students: SEED_STUDENTS,
  evaluators: SEED_EVALUATORS,
  assignments: SEED_ASSIGNMENTS,
  evaluations: SEED_EVALUATIONS,
  fields: SEED_FIELDS,
  tasks: SEED_TASKS,
  periods: SEED_PERIODS,
  publications: SEED_PUBLICATIONS,
}

function validateMaxScore(value: number): boolean {
  return Number.isInteger(value) && value > 0
}

export const useDataStore = create<DataState>()(
  persist(
    (set, get) => ({
      ...initialData,

      addLevel: (name) => {
        const value = name.trim()
        if (!value) return { ok: false, error: 'required', field: 'name' }
        const exists = get().levels.some(
          (l) => l.name.toLowerCase() === value.toLowerCase(),
        )
        if (exists) return { ok: false, error: 'duplicateLevel', field: 'name' }
        const level: StudentLevel = { id: uid(), name: value }
        set({ levels: [...get().levels, level] })
        return { ok: true, data: level }
      },

      updateLevel: (id, name) => {
        const value = name.trim()
        if (!value) return { ok: false, error: 'required', field: 'name' }
        const exists = get().levels.some(
          (l) => l.id !== id && l.name.toLowerCase() === value.toLowerCase(),
        )
        if (exists) return { ok: false, error: 'duplicateLevel', field: 'name' }
        set({
          levels: get().levels.map((l) =>
            l.id === id ? { ...l, name: value } : l,
          ),
        })
        return { ok: true }
      },

      deleteLevel: (id) => {
        const inUse =
          get().students.some((s) => s.levelId === id) ||
          get().tasks.some((t) => t.levelIds.includes(id)) ||
          get().evaluations.some((e) => e.levelId === id) ||
          get().publications.some((p) => p.levelId === id)
        if (inUse) return { ok: false, error: 'levelInUse' }
        set({ levels: get().levels.filter((l) => l.id !== id) })
        return { ok: true }
      },

      addStudent: (input) => {
        const fullName = input.fullName.trim()
        const studentId = input.studentId.trim()
        if (!fullName) return { ok: false, error: 'required', field: 'fullName' }
        if (!studentId)
          return { ok: false, error: 'required', field: 'studentId' }
        if (!input.levelId)
          return { ok: false, error: 'required', field: 'levelId' }

        const students = get().students
        if (isStudentIdTaken(studentId, students)) {
          return { ok: false, error: 'duplicateStudentId', field: 'studentId' }
        }

        let username = input.username.trim()
        if (!username) {
          username = generateUsername(
            fullName,
            studentId,
            students.map((s) => s.username),
          )
        } else if (isUsernameTaken(username, students)) {
          return { ok: false, error: 'duplicateUsername', field: 'username' }
        }

        const student: Student = {
          id: uid(),
          fullName,
          studentId,
          username,
          levelId: input.levelId,
          status: input.status,
          createdAt: new Date().toISOString(),
        }
        set({ students: [...students, student] })
        return { ok: true, data: student }
      },

      updateStudent: (id, input) => {
        const fullName = input.fullName.trim()
        const studentId = input.studentId.trim()
        if (!fullName) return { ok: false, error: 'required', field: 'fullName' }
        if (!studentId)
          return { ok: false, error: 'required', field: 'studentId' }
        if (!input.levelId)
          return { ok: false, error: 'required', field: 'levelId' }

        const students = get().students
        if (isStudentIdTaken(studentId, students, id)) {
          return { ok: false, error: 'duplicateStudentId', field: 'studentId' }
        }
        const username = input.username.trim()
        if (!username)
          return { ok: false, error: 'required', field: 'username' }
        if (isUsernameTaken(username, students, id)) {
          return { ok: false, error: 'duplicateUsername', field: 'username' }
        }

        set({
          students: students.map((s) =>
            s.id === id
              ? {
                  ...s,
                  fullName,
                  studentId,
                  username,
                  levelId: input.levelId,
                  status: input.status,
                }
              : s,
          ),
        })
        return { ok: true }
      },

      setStudentStatus: (id, status) => {
        set({
          students: get().students.map((s) =>
            s.id === id ? { ...s, status } : s,
          ),
        })
      },

      addEvaluator: async (input, password) => {
        const fullName = input.fullName.trim()
        const username = input.username.trim()
        if (!fullName) return { ok: false, error: 'required', field: 'fullName' }
        if (!username)
          return { ok: false, error: 'required', field: 'username' }
        if (!password)
          return { ok: false, error: 'required', field: 'password' }
        if (username.toLowerCase() === ADMIN_ACCOUNT.username.toLowerCase()) {
          return { ok: false, error: 'duplicateUsername', field: 'username' }
        }
        const evaluators = get().evaluators
        if (isUsernameTaken(username, evaluators)) {
          return { ok: false, error: 'duplicateUsername', field: 'username' }
        }
        const evaluator: Evaluator = {
          id: uid(),
          fullName,
          username,
          status: input.status,
          passwordHash: await sha256(password),
          createdAt: new Date().toISOString(),
        }
        set({ evaluators: [...evaluators, evaluator] })
        return { ok: true, data: evaluator }
      },

      updateEvaluator: (id, input) => {
        const fullName = input.fullName.trim()
        const username = input.username.trim()
        if (!fullName) return { ok: false, error: 'required', field: 'fullName' }
        if (!username)
          return { ok: false, error: 'required', field: 'username' }
        if (username.toLowerCase() === ADMIN_ACCOUNT.username.toLowerCase()) {
          return { ok: false, error: 'duplicateUsername', field: 'username' }
        }
        const evaluators = get().evaluators
        if (isUsernameTaken(username, evaluators, id)) {
          return { ok: false, error: 'duplicateUsername', field: 'username' }
        }
        set({
          evaluators: evaluators.map((e) =>
            e.id === id
              ? { ...e, fullName, username, status: input.status }
              : e,
          ),
        })
        return { ok: true }
      },

      resetEvaluatorPassword: async (id, password) => {
        if (!password) return { ok: false, error: 'required', field: 'password' }
        const hash = await sha256(password)
        set({
          evaluators: get().evaluators.map((e) =>
            e.id === id ? { ...e, passwordHash: hash } : e,
          ),
        })
        return { ok: true }
      },

      setEvaluatorStatus: (id, status) => {
        set({
          evaluators: get().evaluators.map((e) =>
            e.id === id ? { ...e, status } : e,
          ),
        })
      },

      deleteEvaluator: (id) => {
        const hasEvaluations = get().evaluations.some(
          (e) => e.evaluatorId === id,
        )
        if (hasEvaluations) return { ok: false, error: 'hasEvaluations' }
        set({
          evaluators: get().evaluators.filter((e) => e.id !== id),
          assignments: get().assignments.filter((a) => a.evaluatorId !== id),
        })
        return { ok: true }
      },

      setAssignment: (evaluatorId, assignment) => {
        const others = get().assignments.filter(
          (a) => a.evaluatorId !== evaluatorId,
        )
        set({
          assignments: [...others, { evaluatorId, ...assignment }],
        })
      },

      addField: (input) => {
        const name = input.name.trim()
        if (!name) return { ok: false, error: 'required', field: 'name' }
        if (!validateMaxScore(input.defaultMaxScore)) {
          return { ok: false, error: 'invalidMaxScore', field: 'defaultMaxScore' }
        }
        const fields = get().fields
        if (
          fields.some((f) => f.name.toLowerCase() === name.toLowerCase())
        ) {
          return { ok: false, error: 'duplicateFieldName', field: 'name' }
        }
        const field: EvaluationField = {
          id: uid(),
          name,
          defaultMaxScore: input.defaultMaxScore,
          description: input.description?.trim() || undefined,
          createdAt: new Date().toISOString(),
        }
        set({ fields: [...fields, field] })
        return { ok: true, data: field }
      },

      updateField: (id, input) => {
        const name = input.name.trim()
        if (!name) return { ok: false, error: 'required', field: 'name' }
        if (!validateMaxScore(input.defaultMaxScore)) {
          return { ok: false, error: 'invalidMaxScore', field: 'defaultMaxScore' }
        }
        const fields = get().fields
        if (
          fields.some(
            (f) => f.id !== id && f.name.toLowerCase() === name.toLowerCase(),
          )
        ) {
          return { ok: false, error: 'duplicateFieldName', field: 'name' }
        }
        set({
          fields: fields.map((f) =>
            f.id === id
              ? {
                  ...f,
                  name,
                  defaultMaxScore: input.defaultMaxScore,
                  description: input.description?.trim() || undefined,
                }
              : f,
          ),
        })
        return { ok: true }
      },

      deleteField: (id) => {
        const inUse = get().tasks.some((t) =>
          t.fields.some((f) => f.fieldId === id),
        )
        if (inUse) return { ok: false, error: 'fieldInUse' }
        set({ fields: get().fields.filter((f) => f.id !== id) })
        return { ok: true }
      },

      addTask: (input) => {
        const result = validateTaskInput(input, get())
        if (!result.ok) return result
        const task: Task = {
          id: uid(),
          name: input.name.trim(),
          description: input.description?.trim() || undefined,
          type: input.type,
          levelIds: input.type === 'level' ? input.levelIds : [],
          periodId: input.periodId,
          status: input.status,
          fields: input.fields.map((f) => ({ ...f })),
          createdAt: new Date().toISOString(),
        }
        set({ tasks: [...get().tasks, task] })
        return { ok: true, data: task }
      },

      updateTask: (id, input) => {
        const existing = get().tasks.find((t) => t.id === id)
        if (!existing) return { ok: false, error: 'notFound' }
        const hasScores = get().evaluations.some(
          (e) => Object.keys(e.scores[id] ?? {}).length > 0,
        )
        if (existing.periodId !== input.periodId && hasScores) {
          return { ok: false, error: 'taskPeriodLocked', field: 'periodId' }
        }
        const closed = get().periods.find(
          (p) => p.id === existing.periodId,
        )?.status === 'closed'
        if (closed && hasScores) {
          return { ok: false, error: 'taskLocked' }
        }
        const result = validateTaskInput(input, get())
        if (!result.ok) return result
        set({
          tasks: get().tasks.map((t) =>
            t.id === id
              ? {
                  ...t,
                  name: input.name.trim(),
                  description: input.description?.trim() || undefined,
                  type: input.type,
                  levelIds: input.type === 'level' ? input.levelIds : [],
                  periodId: input.periodId,
                  status: input.status,
                  fields: input.fields.map((f) => ({ ...f })),
                }
              : t,
          ),
        })
        return { ok: true }
      },

      deleteTask: (id) => {
        const inUse = get().evaluations.some(
          (e) => Object.keys(e.scores[id] ?? {}).length > 0,
        )
        if (inUse) return { ok: false, error: 'taskInUse' }
        set({ tasks: get().tasks.filter((t) => t.id !== id) })
        return { ok: true }
      },

      setTaskStatus: (id, status) => {
        const task = get().tasks.find((t) => t.id === id)
        if (!task) return { ok: false, error: 'notFound' }
        const hasScores = get().evaluations.some(
          (e) => Object.keys(e.scores[id] ?? {}).length > 0,
        )
        const closed =
          get().periods.find((p) => p.id === task.periodId)?.status ===
          'closed'
        if (closed && hasScores) {
          return { ok: false, error: 'taskLocked' }
        }
        if (status === 'active') {
          const total = task.fields.reduce((sum, f) => sum + f.maxScore, 0)
          if (total !== 10) return { ok: false, error: 'fieldsMustTotalTen' }
        }
        set({
          tasks: get().tasks.map((t) => (t.id === id ? { ...t, status } : t)),
        })
        return { ok: true }
      },

      addPeriod: (input) => {
        const result = validatePeriodInput(input)
        if (!result.ok) return result
        const period: EvaluationPeriod = {
          id: uid(),
          name: input.name.trim(),
          startDate: input.startDate || undefined,
          endDate: input.endDate || undefined,
          status: 'closed',
          published: false,
          createdAt: new Date().toISOString(),
        }
        set({ periods: [...get().periods, period] })
        return { ok: true, data: period }
      },

      updatePeriod: (id, input) => {
        const result = validatePeriodInput(input)
        if (!result.ok) return result
        if (!get().periods.some((p) => p.id === id)) {
          return { ok: false, error: 'notFound' }
        }
        set({
          periods: get().periods.map((p) =>
            p.id === id
              ? {
                  ...p,
                  name: input.name.trim(),
                  startDate: input.startDate || undefined,
                  endDate: input.endDate || undefined,
                }
              : p,
          ),
        })
        return { ok: true }
      },

      deletePeriod: (id) => {
        const inUse =
          get().tasks.some((t) => t.periodId === id) ||
          get().evaluations.some((e) => e.periodId === id) ||
          get().publications.some((p) => p.periodId === id)
        if (inUse) return { ok: false, error: 'periodInUse' }
        set({ periods: get().periods.filter((p) => p.id !== id) })
        return { ok: true }
      },

      activatePeriod: (id) => {
        if (!get().periods.some((p) => p.id === id)) {
          return { ok: false, error: 'notFound' }
        }
        set({
          periods: get().periods.map((p) => ({
            ...p,
            status: p.id === id ? 'active' : 'closed',
          })),
        })
        return { ok: true }
      },

      closePeriod: (id) => {
        if (!get().periods.some((p) => p.id === id)) {
          return { ok: false, error: 'notFound' }
        }
        set({
          periods: get().periods.map((p) =>
            p.id === id ? { ...p, status: 'closed' } : p,
          ),
        })
        return { ok: true }
      },

      duplicatePeriod: (id) => {
        const source = get().periods.find((p) => p.id === id)
        if (!source) return { ok: false, error: 'notFound' }
        const now = new Date().toISOString()
        const period: EvaluationPeriod = {
          id: uid(),
          name: `${source.name} (Copy)`,
          status: 'closed',
          published: false,
          createdAt: now,
        }
        const copies = get()
          .tasks.filter((t) => t.periodId === id)
          .map((task) => ({
            ...task,
            id: uid(),
            periodId: period.id,
            fields: task.fields.map((field) => ({ ...field })),
            createdAt: now,
          }))
        set({
          periods: [...get().periods, period],
          tasks: [...get().tasks, ...copies],
        })
        return { ok: true, data: period }
      },

      publishLevel: ({ periodId, levelId, sources, publishedBy }) => {
        const period = get().periods.find((p) => p.id === periodId)
        if (!period) return { ok: false, error: 'notFound' }
        if (!get().levels.some((level) => level.id === levelId)) {
          return { ok: false, error: 'notFound' }
        }

        const students = get().students.filter(
          (student) =>
            student.levelId === levelId && student.status === 'active',
        )
        if (students.length === 0) {
          return { ok: false, error: 'noStudents' }
        }

        const tasks = get().tasks
        const evaluations = get().evaluations
        const entries: PublishedStudentResult[] = students.map((student) => {
          const candidates = evaluations.filter(
            (record) =>
              record.studentId === student.id &&
              record.periodId === periodId,
          )

          let record = sources[student.id]
            ? candidates.find(
                (candidate) => candidate.evaluatorId === sources[student.id],
              )
            : undefined

          if (!record) {
            let bestRank = -1
            for (const candidate of candidates) {
              const progress = getEvaluationProgress(
                candidate,
                getApplicableTasks(tasks, candidate.levelId, periodId),
              )
              const rank =
                (progress.completed ? 100000 : 0) + progress.score
              if (rank > bestRank) {
                bestRank = rank
                record = candidate
              }
            }
          }

          const applicable = getApplicableTasks(
            tasks,
            record?.levelId ?? student.levelId,
            periodId,
          )
          const progress = getEvaluationProgress(record, applicable)

          return {
            studentId: student.id,
            levelId,
            overallScore: progress.score,
            maxScore: progress.maxScore,
            completed: progress.completed,
            tasks: progress.tasks.map(({ task, progress: taskProgress }) => ({
              taskId: task.id,
              name: task.name,
              score: taskProgress.score,
              maxScore: taskProgress.maxScore,
              completed: taskProgress.complete,
            })),
          }
        })

        const publication: LevelPublication = {
          id: uid(),
          periodId,
          levelId,
          publishedAt: new Date().toISOString(),
          publishedBy,
          entries,
        }

        set({
          publications: [
            ...get().publications.filter(
              (entry) =>
                !(
                  entry.periodId === periodId &&
                  entry.levelId === levelId
                ),
            ),
            publication,
          ],
          periods: get().periods.map((entry) =>
            entry.id === periodId ? { ...entry, published: true } : entry,
          ),
        })
        return { ok: true, data: publication }
      },

      unpublishLevel: (periodId, levelId) => {
        if (!get().periods.some((p) => p.id === periodId)) {
          return { ok: false, error: 'notFound' }
        }
        const exists = get().publications.some(
          (entry) =>
            entry.periodId === periodId && entry.levelId === levelId,
        )
        if (!exists) return { ok: false, error: 'notFound' }

        const publications = get().publications.filter(
          (entry) =>
            !(entry.periodId === periodId && entry.levelId === levelId),
        )
        const stillPublished = publications.some(
          (entry) => entry.periodId === periodId,
        )
        set({
          publications,
          periods: get().periods.map((entry) =>
            entry.id === periodId
              ? { ...entry, published: stillPublished }
              : entry,
          ),
        })
        return { ok: true }
      },

      saveScore: (input, options) => {
        const student = get().students.find((s) => s.id === input.studentId)
        if (!student) return { ok: false, error: 'notFound' }
        const period = get().periods.find((p) => p.id === input.periodId)
        if (!period) return { ok: false, error: 'notFound' }
        if (period.status === 'closed' && !options?.allowClosed) {
          return { ok: false, error: 'periodClosed' }
        }
        const task = get().tasks.find((t) => t.id === input.taskId)
        if (!task) return { ok: false, error: 'notFound' }
        if (task.periodId !== input.periodId) {
          return { ok: false, error: 'invalidTask' }
        }
        const field = task.fields.find((f) => f.fieldId === input.fieldId)
        if (!field) return { ok: false, error: 'invalidTask' }
        if (input.value !== null) {
          if (
            !Number.isInteger(input.value) ||
            input.value < 0 ||
            input.value > field.maxScore
          ) {
            return { ok: false, error: 'invalidScore' }
          }
        }

        const evaluations = get().evaluations
        const existing = evaluations.find(
          (record) =>
            record.evaluatorId === input.evaluatorId &&
            record.studentId === input.studentId &&
            record.periodId === input.periodId,
        )
        const updatedAt = new Date().toISOString()

        if (!existing && input.value === null) return { ok: true }

        if (existing) {
          const taskScores = {
            ...(existing.scores[input.taskId] ?? {}),
            [input.fieldId]: input.value,
          }
          set({
            evaluations: evaluations.map((record) =>
              record.id === existing.id
                ? {
                    ...record,
                    scores: { ...record.scores, [input.taskId]: taskScores },
                    updatedAt,
                  }
                : record,
            ),
          })
        } else {
          const record: EvaluationRecord = {
            id: uid(),
            evaluatorId: input.evaluatorId,
            studentId: input.studentId,
            periodId: input.periodId,
            levelId: student.levelId,
            scores: {
              [input.taskId]: { [input.fieldId]: input.value },
            },
            submitted: false,
            updatedAt,
          }
          set({ evaluations: [...evaluations, record] })
        }

        return { ok: true }
      },

      submitEvaluation: (evaluatorId, studentId, periodId, options) => {
        const student = get().students.find((s) => s.id === studentId)
        if (!student) return { ok: false, error: 'notFound' }
        const period = get().periods.find((p) => p.id === periodId)
        if (!period) return { ok: false, error: 'notFound' }
        if (period.status === 'closed' && !options?.allowClosed) {
          return { ok: false, error: 'periodClosed' }
        }
        const record = get().evaluations.find(
          (entry) =>
            entry.evaluatorId === evaluatorId &&
            entry.studentId === studentId &&
            entry.periodId === periodId,
        )
        if (!record) return { ok: false, error: 'incompleteEvaluation' }

        const applicable = getApplicableTasks(
          get().tasks,
          record.levelId,
          periodId,
        )
        const allComplete =
          applicable.length > 0 &&
          applicable.every((task) =>
            task.fields.every(
              (field) =>
                typeof record.scores[task.id]?.[field.fieldId] === 'number',
            ),
          )
        if (!allComplete) {
          return { ok: false, error: 'incompleteEvaluation' }
        }

        set({
          evaluations: get().evaluations.map((entry) =>
            entry.id === record.id
              ? { ...entry, submitted: true, updatedAt: new Date().toISOString() }
              : entry,
          ),
        })
        return { ok: true }
      },

      resetData: () => set({ ...initialData }),
    }),
    {
      name: 'sep.data',
      version: 4,
      migrate: (persistedState, version) => {
        const state = persistedState as DataState & {
          periods?: Array<EvaluationPeriod & { isActive?: boolean }>
          publications?: LevelPublication[]
        }
        let evaluations = state.evaluations ?? SEED_EVALUATIONS
        if (version < 2 && evaluations.length === 0) {
          evaluations = SEED_EVALUATIONS
        }
        let periods = state.periods ?? SEED_PERIODS
        if (version < 3 && Array.isArray(periods)) {
          let normalized = periods.map((period) => ({
            id: period.id,
            name: period.name,
            startDate: period.startDate,
            endDate: period.endDate,
            status:
              period.status ??
              ((period as { isActive?: boolean }).isActive
                ? ('active' as const)
                : ('closed' as const)),
            published: period.published ?? false,
            createdAt: period.createdAt,
          }))
          const firstActive = normalized.findIndex(
            (period) => period.status === 'active',
          )
          if (firstActive !== -1) {
            normalized = normalized.map((period, index) => ({
              ...period,
              status: index === firstActive ? 'active' : 'closed',
            }))
          }
          periods = normalized
        }
        const publications = state.publications ?? []
        return { ...state, evaluations, periods, publications } as DataState
      },
      partialize: (state) => ({
        levels: state.levels,
        students: state.students,
        evaluators: state.evaluators,
        assignments: state.assignments,
        evaluations: state.evaluations,
        fields: state.fields,
        tasks: state.tasks,
        periods: state.periods,
        publications: state.publications,
      }),
    },
  ),
)

function validatePeriodInput(input: PeriodInput): Result {
  if (!input.name.trim()) {
    return { ok: false, error: 'required', field: 'name' }
  }
  if (
    input.startDate &&
    input.endDate &&
    input.startDate > input.endDate
  ) {
    return { ok: false, error: 'invalidDateRange', field: 'endDate' }
  }
  return { ok: true }
}

function validateTaskInput(
  input: TaskInput,
  state: Pick<DataState, 'fields' | 'periods' | 'levels'>,
): Result {
  const name = input.name.trim()
  if (!name) return { ok: false, error: 'required', field: 'name' }
  if (!input.periodId || !state.periods.some((p) => p.id === input.periodId)) {
    return { ok: false, error: 'required', field: 'periodId' }
  }
  if (input.type === 'level' && input.levelIds.length === 0) {
    return { ok: false, error: 'required', field: 'levelIds' }
  }
  if (
    input.type === 'level' &&
    input.levelIds.some((id) => !state.levels.some((l) => l.id === id))
  ) {
    return { ok: false, error: 'invalidTask', field: 'levelIds' }
  }
  if (input.fields.length === 0) {
    return { ok: false, error: 'invalidTask', field: 'fields' }
  }

  const seen = new Set<string>()
  let total = 0
  for (const field of input.fields) {
    if (!state.fields.some((f) => f.id === field.fieldId)) {
      return { ok: false, error: 'invalidTask', field: 'fields' }
    }
    if (seen.has(field.fieldId)) {
      return { ok: false, error: 'duplicateField', field: 'fields' }
    }
    seen.add(field.fieldId)
    if (!validateMaxScore(field.maxScore)) {
      return { ok: false, error: 'invalidMaxScore', field: 'fields' }
    }
    total += field.maxScore
  }

  if (input.status === 'active' && total !== 10) {
    return { ok: false, error: 'fieldsMustTotalTen', field: 'fields' }
  }
  return { ok: true }
}
