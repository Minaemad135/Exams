import { create } from 'zustand'
import type {
  AccountStatus,
  Evaluator,
  EvaluatorAssignment,
  EvaluationField,
  EvaluationPeriod,
  EvaluationRecord,
  LevelPublication,
  Student,
  StudentLevel,
  Task,
  TaskFieldConfig,
  TaskType,
} from '@/types'
import {
  generateUsername,
  isStudentIdTaken,
  isUsernameTaken,
} from '@/lib/students'
import { rpcApi, type LoadedData } from '@/lib/rpcApi'
import { getSessionToken } from '@/lib/session'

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
  | 'passwordTooShort'
  | 'forbidden'
  | 'unauthorized'
  | 'unknown'

const storeErrors = new Set<StoreError>([
  'required',
  'duplicateStudentId',
  'duplicateUsername',
  'duplicateLevel',
  'duplicateFieldName',
  'duplicateField',
  'levelInUse',
  'fieldInUse',
  'taskInUse',
  'taskPeriodLocked',
  'taskLocked',
  'periodInUse',
  'periodClosed',
  'noStudents',
  'invalidDateRange',
  'hasEvaluations',
  'fieldsMustTotalTen',
  'invalidMaxScore',
  'invalidScore',
  'invalidTask',
  'incompleteEvaluation',
  'notFound',
  'passwordTooShort',
  'forbidden',
  'unauthorized',
  'unknown',
])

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

  hydrate: (data: LoadedData) => void
  clear: () => void

  addLevel: (name: string) => Promise<ResultWith<StudentLevel>>
  updateLevel: (id: string, name: string) => Promise<Result>
  deleteLevel: (id: string) => Promise<Result>

  addStudent: (input: StudentInput) => Promise<ResultWith<Student>>
  updateStudent: (id: string, input: StudentInput) => Promise<Result>
  setStudentStatus: (id: string, status: AccountStatus) => Promise<Result>

  addEvaluator: (
    input: EvaluatorInput,
    password: string,
  ) => Promise<ResultWith<Evaluator>>
  updateEvaluator: (id: string, input: EvaluatorInput) => Promise<Result>
  resetEvaluatorPassword: (id: string, password: string) => Promise<Result>
  setEvaluatorStatus: (id: string, status: AccountStatus) => Promise<Result>
  deleteEvaluator: (id: string) => Promise<Result>

  setAssignment: (
    evaluatorId: string,
    assignment: Omit<EvaluatorAssignment, 'evaluatorId'>,
  ) => Promise<Result>

  addField: (input: FieldInput) => Promise<ResultWith<EvaluationField>>
  updateField: (id: string, input: FieldInput) => Promise<Result>
  deleteField: (id: string) => Promise<Result>

  addTask: (input: TaskInput) => Promise<ResultWith<Task>>
  updateTask: (id: string, input: TaskInput) => Promise<Result>
  deleteTask: (id: string) => Promise<Result>
  setTaskStatus: (id: string, status: AccountStatus) => Promise<Result>

  addPeriod: (input: PeriodInput) => Promise<ResultWith<EvaluationPeriod>>
  updatePeriod: (id: string, input: PeriodInput) => Promise<Result>
  deletePeriod: (id: string) => Promise<Result>
  activatePeriod: (id: string) => Promise<Result>
  closePeriod: (id: string) => Promise<Result>
  duplicatePeriod: (id: string) => Promise<ResultWith<EvaluationPeriod>>

  publishLevel: (input: {
    periodId: string
    levelId: string
    sources: Record<string, string | undefined>
    publishedBy: string
  }) => Promise<ResultWith<LevelPublication>>
  unpublishLevel: (periodId: string, levelId: string) => Promise<Result>

  saveScore: (
    input: ScoreInput,
    options?: { allowClosed?: boolean },
  ) => Promise<Result>
  submitEvaluation: (
    evaluatorId: string,
    studentId: string,
    periodId: string,
    options?: { allowClosed?: boolean },
  ) => Promise<Result>

  resetData: () => void
}

const uid = () => crypto.randomUUID()

const createEmptyData = (): LoadedData => ({
  levels: [],
  students: [],
  evaluators: [],
  assignments: [],
  evaluations: [],
  fields: [],
  tasks: [],
  periods: [],
  publications: [],
})

const scoreWriteQueues = new Map<string, Promise<unknown>>()
const pendingScoreWrites = new Set<Promise<unknown>>()
let dataEpoch = 0

function scoreWriteKey(input: ScoreInput): string {
  return JSON.stringify([
    input.evaluatorId,
    input.studentId,
    input.periodId,
    input.taskId,
    input.fieldId,
  ])
}

function enqueueScoreWrite<T>(
  key: string,
  task: () => Promise<T>,
): Promise<T> {
  const previous = scoreWriteQueues.get(key) ?? Promise.resolve()
  const next = previous.catch(() => undefined).then(task)
  scoreWriteQueues.set(key, next)
  pendingScoreWrites.add(next)

  const cleanup = () => {
    pendingScoreWrites.delete(next)
    if (scoreWriteQueues.get(key) === next) {
      scoreWriteQueues.delete(key)
    }
  }
  next.then(cleanup, cleanup)

  return next
}

async function flushScoreWrites(): Promise<void> {
  while (pendingScoreWrites.size > 0) {
    await Promise.allSettled([...pendingScoreWrites])
  }
}

function fail(error: string): Fail {
  return {
    ok: false,
    error: storeErrors.has(error as StoreError)
      ? (error as StoreError)
      : 'unknown',
  }
}

function caughtFailure(caught: unknown): Fail {
  const message = caught instanceof Error ? caught.message : ''
  if (message.includes('unauthorized')) {
    return { ok: false, error: 'unauthorized' }
  }
  if (message.includes('forbidden')) {
    return { ok: false, error: 'forbidden' }
  }
  return { ok: false, error: 'unknown' }
}

function validateMaxScore(value: number): boolean {
  return Number.isInteger(value) && value > 0
}

export const useDataStore = create<DataState>()((set, get) => {
  const refreshData = async (): Promise<boolean> => {
    const token = getSessionToken()
    if (!token) return false

    try {
      const data = await rpcApi.loadData(token)
      set({ ...data })
      return true
    } catch {
      return false
    }
  }

  return {
    ...createEmptyData(),

    hydrate: (data) => set({ ...data }),
    clear: () => {
      dataEpoch += 1
      scoreWriteQueues.clear()
      pendingScoreWrites.clear()
      set({ ...createEmptyData() })
    },

    addLevel: async (name) => {
      const value = name.trim()
      if (!value) return { ok: false, error: 'required', field: 'name' }

      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.addLevel(token, value)
        if (!result.ok) return fail(result.error)

        set({ levels: [...get().levels, result.data] })
        return { ok: true, data: result.data }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    updateLevel: async (id, name) => {
      const value = name.trim()
      if (!value) return { ok: false, error: 'required', field: 'name' }

      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.updateLevel(token, id, value)
        if (!result.ok) return fail(result.error)

        set({
          levels: get().levels.map((level) =>
            level.id === id ? { ...level, name: value } : level,
          ),
        })
        return { ok: true }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    deleteLevel: async (id) => {
      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.deleteLevel(token, id)
        if (!result.ok) return fail(result.error)

        set({ levels: get().levels.filter((level) => level.id !== id) })
        return { ok: true }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    addStudent: async (input) => {
      const fullName = input.fullName.trim()
      const studentId = input.studentId.trim()
      if (!fullName) {
        return { ok: false, error: 'required', field: 'fullName' }
      }
      if (!studentId) {
        return { ok: false, error: 'required', field: 'studentId' }
      }
      if (!input.levelId) {
        return { ok: false, error: 'required', field: 'levelId' }
      }

      const students = get().students
      if (isStudentIdTaken(studentId, students)) {
        return {
          ok: false,
          error: 'duplicateStudentId',
          field: 'studentId',
        }
      }

      let username = input.username.trim()
      if (!username) {
        username = generateUsername(
          fullName,
          studentId,
          students.map((student) => student.username),
        )
      } else if (isUsernameTaken(username, students)) {
        return { ok: false, error: 'duplicateUsername', field: 'username' }
      }

      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.addStudent(token, {
          ...input,
          fullName,
          studentId,
          username,
        })
        if (!result.ok) return fail(result.error)

        set({ students: [...students, result.data] })
        return { ok: true, data: result.data }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    updateStudent: async (id, input) => {
      const fullName = input.fullName.trim()
      const studentId = input.studentId.trim()
      const username = input.username.trim()
      if (!fullName) {
        return { ok: false, error: 'required', field: 'fullName' }
      }
      if (!studentId) {
        return { ok: false, error: 'required', field: 'studentId' }
      }
      if (!input.levelId) {
        return { ok: false, error: 'required', field: 'levelId' }
      }
      if (!username) {
        return { ok: false, error: 'required', field: 'username' }
      }

      const students = get().students
      if (isStudentIdTaken(studentId, students, id)) {
        return {
          ok: false,
          error: 'duplicateStudentId',
          field: 'studentId',
        }
      }
      if (isUsernameTaken(username, students, id)) {
        return { ok: false, error: 'duplicateUsername', field: 'username' }
      }

      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.updateStudent(token, id, {
          ...input,
          fullName,
          studentId,
          username,
        })
        if (!result.ok) return fail(result.error)

        set({
          students: students.map((student) =>
            student.id === id
              ? {
                  ...student,
                  fullName,
                  studentId,
                  username,
                  levelId: input.levelId,
                  status: input.status,
                }
              : student,
          ),
        })
        return { ok: true }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    setStudentStatus: async (id, status) => {
      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.setStudentStatus(token, id, status)
        if (!result.ok) return fail(result.error)

        set({
          students: get().students.map((student) =>
            student.id === id ? { ...student, status } : student,
          ),
        })
        return { ok: true }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    addEvaluator: async (input, password) => {
      const fullName = input.fullName.trim()
      const username = input.username.trim()
      if (!fullName) {
        return { ok: false, error: 'required', field: 'fullName' }
      }
      if (!username) {
        return { ok: false, error: 'required', field: 'username' }
      }
      if (!password) {
        return { ok: false, error: 'required', field: 'password' }
      }

      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.addEvaluator(token, {
          ...input,
          fullName,
          username,
          password,
        })
        if (!result.ok) return fail(result.error)

        set({ evaluators: [...get().evaluators, result.data] })
        return { ok: true, data: result.data }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    updateEvaluator: async (id, input) => {
      const fullName = input.fullName.trim()
      const username = input.username.trim()
      if (!fullName) {
        return { ok: false, error: 'required', field: 'fullName' }
      }
      if (!username) {
        return { ok: false, error: 'required', field: 'username' }
      }

      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.updateEvaluator(token, id, {
          ...input,
          fullName,
          username,
        })
        if (!result.ok) return fail(result.error)

        set({
          evaluators: get().evaluators.map((evaluator) =>
            evaluator.id === id
              ? { ...evaluator, fullName, username, status: input.status }
              : evaluator,
          ),
        })
        return { ok: true }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    resetEvaluatorPassword: async (id, password) => {
      if (!password) {
        return { ok: false, error: 'required', field: 'password' }
      }

      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.resetEvaluatorPassword(
          token,
          id,
          password,
        )
        return result.ok ? { ok: true } : fail(result.error)
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    setEvaluatorStatus: async (id, status) => {
      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.setEvaluatorStatus(token, id, status)
        if (!result.ok) return fail(result.error)

        set({
          evaluators: get().evaluators.map((evaluator) =>
            evaluator.id === id ? { ...evaluator, status } : evaluator,
          ),
        })
        return { ok: true }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    deleteEvaluator: async (id) => {
      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.deleteEvaluator(token, id)
        if (!result.ok) return fail(result.error)

        set({
          evaluators: get().evaluators.filter(
            (evaluator) => evaluator.id !== id,
          ),
          assignments: get().assignments.filter(
            (assignment) => assignment.evaluatorId !== id,
          ),
        })
        return { ok: true }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    setAssignment: async (evaluatorId, assignment) => {
      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.setAssignment(
          token,
          evaluatorId,
          assignment.mode,
          assignment.levelIds,
          assignment.studentIds,
        )
        if (!result.ok) return fail(result.error)

        const others = get().assignments.filter(
          (entry) => entry.evaluatorId !== evaluatorId,
        )
        set({ assignments: [...others, result.data] })
        return { ok: true }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    addField: async (input) => {
      const name = input.name.trim()
      if (!name) return { ok: false, error: 'required', field: 'name' }
      if (!validateMaxScore(input.defaultMaxScore)) {
        return {
          ok: false,
          error: 'invalidMaxScore',
          field: 'defaultMaxScore',
        }
      }

      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.addField(token, {
          ...input,
          name,
        })
        if (!result.ok) return fail(result.error)

        set({ fields: [...get().fields, result.data] })
        return { ok: true, data: result.data }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    updateField: async (id, input) => {
      const name = input.name.trim()
      if (!name) return { ok: false, error: 'required', field: 'name' }
      if (!validateMaxScore(input.defaultMaxScore)) {
        return {
          ok: false,
          error: 'invalidMaxScore',
          field: 'defaultMaxScore',
        }
      }

      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.updateField(token, id, {
          ...input,
          name,
        })
        if (!result.ok) return fail(result.error)

        set({
          fields: get().fields.map((field) =>
            field.id === id
              ? {
                  ...field,
                  name,
                  defaultMaxScore: input.defaultMaxScore,
                  description: input.description?.trim() || undefined,
                }
              : field,
          ),
        })
        return { ok: true }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    deleteField: async (id) => {
      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.deleteField(token, id)
        if (!result.ok) return fail(result.error)

        set({ fields: get().fields.filter((field) => field.id !== id) })
        return { ok: true }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    addTask: async (input) => {
      const validation = validateTaskInput(input, get())
      if (!validation.ok) return validation

      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.addTask(token, {
          ...input,
          name: input.name.trim(),
        })
        if (!result.ok) return fail(result.error)

        set({ tasks: [...get().tasks, result.data] })
        return { ok: true, data: result.data }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    updateTask: async (id, input) => {
      const validation = validateTaskInput(input, get())
      if (!validation.ok) return validation

      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.updateTask(token, id, {
          ...input,
          name: input.name.trim(),
        })
        if (!result.ok) return fail(result.error)

        set({
          tasks: get().tasks.map((task) =>
            task.id === id
              ? {
                  ...task,
                  name: input.name.trim(),
                  description: input.description?.trim() || undefined,
                  type: input.type,
                  levelIds:
                    input.type === 'level' ? input.levelIds : [],
                  periodId: input.periodId,
                  status: input.status,
                  fields: input.fields.map((field) => ({ ...field })),
                }
              : task,
          ),
        })
        return { ok: true }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    deleteTask: async (id) => {
      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.deleteTask(token, id)
        if (!result.ok) return fail(result.error)

        set({ tasks: get().tasks.filter((task) => task.id !== id) })
        return { ok: true }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    setTaskStatus: async (id, status) => {
      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.setTaskStatus(token, id, status)
        if (!result.ok) return fail(result.error)

        set({
          tasks: get().tasks.map((task) =>
            task.id === id ? { ...task, status } : task,
          ),
        })
        return { ok: true }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    addPeriod: async (input) => {
      const validation = validatePeriodInput(input)
      if (!validation.ok) return validation

      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.addPeriod(token, {
          ...input,
          name: input.name.trim(),
        })
        if (!result.ok) return fail(result.error)

        set({ periods: [...get().periods, result.data] })
        return { ok: true, data: result.data }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    updatePeriod: async (id, input) => {
      const validation = validatePeriodInput(input)
      if (!validation.ok) return validation

      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.updatePeriod(token, id, {
          ...input,
          name: input.name.trim(),
        })
        if (!result.ok) return fail(result.error)

        set({
          periods: get().periods.map((period) =>
            period.id === id
              ? {
                  ...period,
                  name: input.name.trim(),
                  startDate: input.startDate || undefined,
                  endDate: input.endDate || undefined,
                }
              : period,
          ),
        })
        return { ok: true }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    deletePeriod: async (id) => {
      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.deletePeriod(token, id)
        if (!result.ok) return fail(result.error)

        set({ periods: get().periods.filter((period) => period.id !== id) })
        return { ok: true }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    activatePeriod: async (id) => {
      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.activatePeriod(token, id)
        if (!result.ok) return fail(result.error)

        set({
          periods: get().periods.map((period) => ({
            ...period,
            status: period.id === id ? 'active' : 'closed',
          })),
        })
        return { ok: true }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    closePeriod: async (id) => {
      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.closePeriod(token, id)
        if (!result.ok) return fail(result.error)

        set({
          periods: get().periods.map((period) =>
            period.id === id ? { ...period, status: 'closed' } : period,
          ),
        })
        return { ok: true }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    duplicatePeriod: async (id) => {
      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.duplicatePeriod(token, id)
        if (!result.ok) return fail(result.error)

        const refreshed = await refreshData()
        if (!refreshed) {
          set({ periods: [...get().periods, result.data] })
        }
        return { ok: true, data: result.data }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    publishLevel: async ({ periodId, levelId, sources }) => {
      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      const normalizedSources: Record<string, string> = {}
      for (const [studentId, evaluatorId] of Object.entries(sources)) {
        if (evaluatorId) normalizedSources[studentId] = evaluatorId
      }

      try {
        await flushScoreWrites()
        const result = await rpcApi.publishLevel(
          token,
          periodId,
          levelId,
          normalizedSources,
        )
        if (!result.ok) return fail(result.error)

        set({
          publications: [
            ...get().publications.filter(
              (publication) =>
                !(
                  publication.periodId === periodId &&
                  publication.levelId === levelId
                ),
            ),
            result.data,
          ],
          periods: get().periods.map((period) =>
            period.id === periodId
              ? { ...period, published: true }
              : period,
          ),
        })
        return { ok: true, data: result.data }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    unpublishLevel: async (periodId, levelId) => {
      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        const result = await rpcApi.unpublishLevel(token, periodId, levelId)
        if (!result.ok) return fail(result.error)

        const publications = get().publications.filter(
          (publication) =>
            !(
              publication.periodId === periodId &&
              publication.levelId === levelId
            ),
        )
        const stillPublished = publications.some(
          (publication) => publication.periodId === periodId,
        )

        set({
          publications,
          periods: get().periods.map((period) =>
            period.id === periodId
              ? { ...period, published: stillPublished }
              : period,
          ),
        })
        return { ok: true }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    saveScore: async (input, options) => {
      const student = get().students.find(
        (entry) => entry.id === input.studentId,
      )
      if (!student) return { ok: false, error: 'notFound' }

      const period = get().periods.find(
        (entry) => entry.id === input.periodId,
      )
      if (!period) return { ok: false, error: 'notFound' }
      if (period.status === 'closed' && !options?.allowClosed) {
        return { ok: false, error: 'periodClosed' }
      }

      const task = get().tasks.find((entry) => entry.id === input.taskId)
      if (!task) return { ok: false, error: 'notFound' }
      if (task.periodId !== input.periodId) {
        return { ok: false, error: 'invalidTask' }
      }

      const field = task.fields.find(
        (entry) => entry.fieldId === input.fieldId,
      )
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

      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      const epoch = dataEpoch
      return enqueueScoreWrite<Result>(scoreWriteKey(input), async () => {
        try {
          const result = await rpcApi.saveScore(
            token,
            input,
            options?.allowClosed ?? false,
          )
          if (!result.ok) return fail(result.error)
          if (epoch !== dataEpoch) return { ok: true }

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
                      scores: {
                        ...record.scores,
                        [input.taskId]: taskScores,
                      },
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
        } catch (caught) {
          return caughtFailure(caught)
        }
      })
    },

    submitEvaluation: async (
      evaluatorId,
      studentId,
      periodId,
      options,
    ) => {
      const token = getSessionToken()
      if (!token) return { ok: false, error: 'unauthorized' }

      try {
        await flushScoreWrites()
        const result = await rpcApi.submitEvaluation(
          token,
          evaluatorId,
          studentId,
          periodId,
          options?.allowClosed ?? false,
        )
        if (!result.ok) return fail(result.error)

        set({
          evaluations: get().evaluations.map((record) =>
            record.evaluatorId === evaluatorId &&
            record.studentId === studentId &&
            record.periodId === periodId
              ? {
                  ...record,
                  submitted: true,
                  updatedAt: new Date().toISOString(),
                }
              : record,
          ),
        })
        return { ok: true }
      } catch (caught) {
        return caughtFailure(caught)
      }
    },

    resetData: () => {
      dataEpoch += 1
      scoreWriteQueues.clear()
      pendingScoreWrites.clear()
      set({ ...createEmptyData() })
    },
  }
})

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
