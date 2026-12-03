import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Role, SessionUser } from '@/types'
import { ADMIN_ACCOUNT } from '@/data/seed'
import { useDataStore } from '@/store/dataStore'
import { sha256 } from '@/lib/hash'

export type LoginResult =
  | { ok: true; user: SessionUser }
  | { ok: false; error: 'invalidCredentials' | 'inactiveAccount' | 'notFound' }

interface AuthState {
  user: SessionUser | null
  impersonator: SessionUser | null
  loginStaff: (
    role: Exclude<Role, 'student'>,
    username: string,
    password: string,
  ) => Promise<LoginResult>
  loginStudent: (identifier: string) => LoginResult
  loginAsStudent: (studentId: string) => LoginResult
  returnToAdmin: () => void
  logout: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      impersonator: null,
      loginStaff: async (role, username, password) => {
        const hash = await sha256(password)
        const uname = username.trim().toLowerCase()

        if (role === 'admin') {
          if (
            uname !== ADMIN_ACCOUNT.username ||
            hash !== ADMIN_ACCOUNT.passwordHash
          ) {
            return { ok: false, error: 'invalidCredentials' }
          }
          const user: SessionUser = {
            id: ADMIN_ACCOUNT.id,
            role: 'admin',
            username: ADMIN_ACCOUNT.username,
            fullName: ADMIN_ACCOUNT.fullName,
          }
          set({ user, impersonator: null })
          return { ok: true, user }
        }

        const evaluator = useDataStore
          .getState()
          .evaluators.find((e) => e.username.toLowerCase() === uname)
        if (!evaluator || evaluator.passwordHash !== hash) {
          return { ok: false, error: 'invalidCredentials' }
        }
        if (evaluator.status !== 'active') {
          return { ok: false, error: 'inactiveAccount' }
        }
        const user: SessionUser = {
          id: evaluator.id,
          role: 'evaluator',
          username: evaluator.username,
          fullName: evaluator.fullName,
        }
        set({ user, impersonator: null })
        return { ok: true, user }
      },
      loginStudent: (identifier) => {
        const value = identifier.trim().toLowerCase()
        if (!value) return { ok: false, error: 'notFound' }

        const student = useDataStore
          .getState()
          .students.find(
            (s) =>
              s.studentId.toLowerCase() === value ||
              s.username.toLowerCase() === value,
          )
        if (!student) return { ok: false, error: 'notFound' }
        if (student.status !== 'active') {
          return { ok: false, error: 'inactiveAccount' }
        }
        const user: SessionUser = {
          id: student.id,
          role: 'student',
          username: student.username,
          fullName: student.fullName,
          studentId: student.studentId,
          levelId: student.levelId,
        }
        set({ user, impersonator: null })
        return { ok: true, user }
      },
      loginAsStudent: (studentId) => {
        const current = get().user
        if (!current || current.role !== 'admin') {
          return { ok: false, error: 'invalidCredentials' }
        }
        const student = useDataStore
          .getState()
          .students.find((entry) => entry.id === studentId)
        if (!student) return { ok: false, error: 'notFound' }

        const user: SessionUser = {
          id: student.id,
          role: 'student',
          username: student.username,
          fullName: student.fullName,
          studentId: student.studentId,
          levelId: student.levelId,
        }
        set({ impersonator: current, user })
        return { ok: true, user }
      },
      returnToAdmin: () => {
        const impersonator = get().impersonator
        if (!impersonator) return
        set({ user: impersonator, impersonator: null })
      },
      logout: () => set({ user: null, impersonator: null }),
    }),
    {
      name: 'sep.auth',
      partialize: (state) => ({
        user: state.user,
        impersonator: state.impersonator,
      }),
    },
  ),
)
