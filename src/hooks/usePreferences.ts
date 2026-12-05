import { useEffect, useRef } from 'react'
import { useAuthStore } from '@/store/authStore'
import { useUiStore } from '@/store/uiStore'
import i18n from '@/lib/i18n'

/** Applies theme + language preferences to the document and i18n. */
export function usePreferences() {
  const user = useAuthStore((s) => s.user)
  const theme = useUiStore((s) => s.theme)
  const language = useUiStore((s) => s.language)
  const applyUserPreferences = useUiStore((s) => s.applyUserPreferences)
  const saveUserPreferences = useUiStore((s) => s.saveUserPreferences)
  const previousUserId = useRef<string | null>(null)

  useEffect(() => {
    const userId = user?.id ?? null
    if (!userId) {
      previousUserId.current = null
      return
    }
    if (previousUserId.current !== userId) {
      previousUserId.current = userId
      applyUserPreferences(userId)
      return
    }
    saveUserPreferences(userId, { theme, language })
  }, [
    user?.id,
    theme,
    language,
    applyUserPreferences,
    saveUserPreferences,
  ])

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    root.style.colorScheme = theme
  }, [theme])

  useEffect(() => {
    const root = document.documentElement
    root.lang = language
    root.dir = language === 'ar' ? 'rtl' : 'ltr'
    document.title = i18n.t('common.appName')
    if (i18n.language !== language) {
      void i18n.changeLanguage(language)
    }
  }, [language])
}
