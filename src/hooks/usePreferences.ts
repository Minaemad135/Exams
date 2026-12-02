import { useEffect } from 'react'
import { useUiStore } from '@/store/uiStore'
import i18n from '@/lib/i18n'

/** Applies theme + language preferences to the document and i18n. */
export function usePreferences() {
  const theme = useUiStore((s) => s.theme)
  const language = useUiStore((s) => s.language)

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    root.style.colorScheme = theme
  }, [theme])

  useEffect(() => {
    const root = document.documentElement
    root.lang = language
    root.dir = language === 'ar' ? 'rtl' : 'ltr'
    if (i18n.language !== language) {
      void i18n.changeLanguage(language)
    }
  }, [language])
}
