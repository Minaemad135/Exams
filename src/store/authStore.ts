import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { SessionUser } from '@/types'
import { useDataStore } from '@/store/dataStore'
import { rpcApi } from '@/lib/rpcApi'
import { setSessionToken } from '@/lib/session'

export type LoginError =
  | 'invalidCredentials'
  | 'inactiveAccount'
  | 'notFound'
  | 'loadFailed'

export type LoginResult =
  | { ok: true; user: SessionUser }
  | { ok: false; error: LoginError }

export type PasswordChangeError =
  | 'required'
  | 'passwordTooShort'
  | 'invalidCredentials'
  | 'unauthorized'
  | 'loadFailed'

export type PasswordChangeResult =
  | { ok: true }
  | { ok: false; error: PasswordChangeError }

interface AuthState {
  user: SessionUser | null
  impersonator: SessionUser | null
  token: string | null
  impersonatorToken: string | null
  initialized: boolean
  initializing: boolean
  initialize: () => Promise<void>
  loginStaff: (username: string, password: string) => Promise<LoginResult>
  loginStudent: (identifier: string) => Promise<LoginResult>
  loginAsStudent: (studentId: string) => Promise<LoginResult>
  changePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<PasswordChangeResult>
  returnToAdmin: () => Promise<void>
  logout: () => Promise<void>
}

function mapLoginError(error: string): LoginError {
  if (error === 'inactiveAccount' || error === 'notFound') return error
  return 'invalidCredentials'
}

async function hydrateFor(token: string): Promise<void> {
  const data = await rpcApi.loadData(token)
  useDataStore.getState().hydrate(data)
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      impersonator: null,
      token: null,
      impersonatorToken: null,
      initialized: false,
      initializing: false,

      initialize: async () => {
        if (get().initialized || get().initializing) return

        set({ initializing: true })
        const token = get().token

        if (!token) {
          setSessionToken(null)
          useDataStore.getState().clear()
          set({
            user: null,
            impersonator: null,
            impersonatorToken: null,
            initialized: true,
            initializing: false,
          })
          return
        }

        setSessionToken(token)

        try {
          const me = await rpcApi.me(token)
          if (!me.ok) throw new Error(me.error)

          await hydrateFor(token)

          const impersonating = me.user.role === 'student'
          set({
            user: me.user,
            impersonator: impersonating ? get().impersonator : null,
            impersonatorToken: impersonating
              ? get().impersonatorToken
              : null,
            initialized: true,
            initializing: false,
          })
        } catch {
          setSessionToken(null)
          useDataStore.getState().clear()
          set({
            user: null,
            impersonator: null,
            token: null,
            impersonatorToken: null,
            initialized: true,
            initializing: false,
          })
        }
      },

      loginStaff: async (username, password) => {
        let result: Awaited<ReturnType<typeof rpcApi.loginStaff>> | null = null
        try {
          result = await rpcApi.loginStaff(username, password)
        } catch {
          return { ok: false, error: 'loadFailed' }
        }
        if (!result) return { ok: false, error: 'loadFailed' }
        if (!result.ok) {
          return { ok: false, error: mapLoginError(result.error) }
        }

        setSessionToken(result.token)

        try {
          await hydrateFor(result.token)
        } catch {
          await rpcApi.logout(result.token).catch(() => undefined)
          setSessionToken(null)
          useDataStore.getState().clear()
          return { ok: false, error: 'loadFailed' }
        }

        set({
          user: result.user,
          token: result.token,
          impersonator: null,
          impersonatorToken: null,
          initialized: true,
        })
        return { ok: true, user: result.user }
      },

      loginStudent: async (identifier) => {
        let result: Awaited<ReturnType<typeof rpcApi.loginStudent>> | null = null
        try {
          result = await rpcApi.loginStudent(identifier)
        } catch {
          return { ok: false, error: 'loadFailed' }
        }
        if (!result) return { ok: false, error: 'loadFailed' }
        if (!result.ok) {
          return { ok: false, error: mapLoginError(result.error) }
        }

        setSessionToken(result.token)

        try {
          await hydrateFor(result.token)
        } catch {
          await rpcApi.logout(result.token).catch(() => undefined)
          setSessionToken(null)
          useDataStore.getState().clear()
          return { ok: false, error: 'loadFailed' }
        }

        set({
          user: result.user,
          token: result.token,
          impersonator: null,
          impersonatorToken: null,
          initialized: true,
        })
        return { ok: true, user: result.user }
      },

      loginAsStudent: async (studentId) => {
        const current = get().user
        const currentToken = get().token
        if (!current || current.role !== 'admin' || !currentToken) {
          return { ok: false, error: 'invalidCredentials' }
        }

        let result: Awaited<
          ReturnType<typeof rpcApi.impersonateStudent>
        > | null = null
        try {
          result = await rpcApi.impersonateStudent(currentToken, studentId)
        } catch {
          return { ok: false, error: 'loadFailed' }
        }
        if (!result) return { ok: false, error: 'loadFailed' }
        if (!result.ok) {
          return {
            ok: false,
            error:
              result.error === 'notFound' ? 'notFound' : 'invalidCredentials',
          }
        }

        setSessionToken(result.token)

        try {
          await hydrateFor(result.token)
        } catch {
          await rpcApi.endImpersonation(result.token).catch(() => undefined)
          setSessionToken(currentToken)
          return { ok: false, error: 'loadFailed' }
        }

        set({
          user: result.user,
          token: result.token,
          impersonator: current,
          impersonatorToken: currentToken,
        })
        return { ok: true, user: result.user }
      },

      changePassword: async (currentPassword, newPassword) => {
        const token = get().token
        if (!token) return { ok: false, error: 'unauthorized' }
        if (!currentPassword) return { ok: false, error: 'required' }
        if (!newPassword) return { ok: false, error: 'required' }
        if (newPassword.length < 6) {
          return { ok: false, error: 'passwordTooShort' }
        }

        try {
          const result = await rpcApi.changePassword(
            token,
            currentPassword,
            newPassword,
          )
          if (result.ok) return { ok: true }
          if (
            result.error === 'required' ||
            result.error === 'passwordTooShort' ||
            result.error === 'invalidCredentials'
          ) {
            return { ok: false, error: result.error }
          }
          return { ok: false, error: 'loadFailed' }
        } catch (caught) {
          const message = caught instanceof Error ? caught.message : ''
          if (message.includes('unauthorized')) {
            return { ok: false, error: 'unauthorized' }
          }
          return { ok: false, error: 'loadFailed' }
        }
      },

      returnToAdmin: async () => {
        const { impersonator, impersonatorToken, token } = get()
        if (!impersonator || !impersonatorToken) return

        if (token) {
          await rpcApi.endImpersonation(token).catch(() => undefined)
        }

        setSessionToken(impersonatorToken)

        try {
          await hydrateFor(impersonatorToken)
        } catch {
          useDataStore.getState().clear()
        }

        set({
          user: impersonator,
          token: impersonatorToken,
          impersonator: null,
          impersonatorToken: null,
        })
      },

      logout: async () => {
        const { token, impersonatorToken } = get()
        const tokens = [token, impersonatorToken].filter(
          (value): value is string => Boolean(value),
        )

        await Promise.all(
          tokens.map((value) =>
            rpcApi.logout(value).catch(() => undefined),
          ),
        )

        setSessionToken(null)
        useDataStore.getState().clear()
        set({
          user: null,
          impersonator: null,
          token: null,
          impersonatorToken: null,
          initialized: true,
        })
      },
    }),
    {
      name: 'sep.auth',
      partialize: (state) => ({
        user: state.user,
        impersonator: state.impersonator,
        token: state.token,
        impersonatorToken: state.impersonatorToken,
      }),
    },
  ),
)
