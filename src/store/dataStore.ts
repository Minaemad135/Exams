import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  AccountStatus,
  Evaluator,
  EvaluatorAssignment,
  EvaluationRecord,
  Student,
  StudentLevel,
} from '@/types'
import {
  SEED_ASSIGNMENTS,
  SEED_EVALUATORS,
  SEED_LEVELS,
  SEED_STUDENTS,
} from '@/data/seed'
import {
  generateUsername,
  isStudentIdTaken,
  isUsernameTaken,
} from '@/lib/students'
import { sha256 } from '@/lib/hash'

export type StoreError =
  | 'required'
  | 'duplicateStudentId'
  | 'duplicateUsername'
  | 'duplicateLevel'
  | 'levelInUse'
  | 'hasEvaluations'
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

export type Fail = { ok: false; error: StoreError; field?: string }
export type Result = { ok: true } | Fail
export type ResultWith<T> = { ok: true; data: T } | Fail

interface DataState {
  levels: StudentLevel[]
  students: Student[]
  evaluators: Evaluator[]
  assignments: EvaluatorAssignment[]
  evaluations: EvaluationRecord[]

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

  resetData: () => void
}

const uid = () => crypto.randomUUID()

const initialData = {
  levels: SEED_LEVELS,
  students: SEED_STUDENTS,
  evaluators: SEED_EVALUATORS,
  assignments: SEED_ASSIGNMENTS,
  evaluations: [] as EvaluationRecord[],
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
        const inUse = get().students.some((s) => s.levelId === id)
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

      resetData: () => set({ ...initialData }),
    }),
    {
      name: 'sep.data',
      version: 1,
      partialize: (state) => ({
        levels: state.levels,
        students: state.students,
        evaluators: state.evaluators,
        assignments: state.assignments,
        evaluations: state.evaluations,
      }),
    },
  ),
)
