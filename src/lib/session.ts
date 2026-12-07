const STORAGE_KEY = 'sep.session'

let sessionToken: string | null = null

export function getSessionToken(): string | null {
  if (sessionToken) return sessionToken

  if (typeof window === 'undefined') return null
  sessionToken = window.localStorage.getItem(STORAGE_KEY)
  return sessionToken
}

export function setSessionToken(token: string | null): void {
  sessionToken = token

  if (typeof window === 'undefined') return

  if (token) {
    window.localStorage.setItem(STORAGE_KEY, token)
  } else {
    window.localStorage.removeItem(STORAGE_KEY)
  }
}
