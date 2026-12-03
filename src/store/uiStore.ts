import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Theme = 'light' | 'dark'
export type Language = 'en' | 'ar'

export interface UserPreference {
  theme: Theme
  language: Language
}

interface UiState {
  theme: Theme
  language: Language
  userPreferences: Record<string, UserPreference>
  mobileNavOpen: boolean
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
  setLanguage: (language: Language) => void
  applyUserPreferences: (userId: string) => void
  saveUserPreferences: (
    userId: string,
    preferences: Partial<UserPreference>,
  ) => void
  setMobileNavOpen: (open: boolean) => void
  toggleMobileNav: () => void
}

export const useUiStore = create<UiState>()(
  persist(
    (set, get) => ({
      theme: 'light',
      language: 'en',
      userPreferences: {},
      mobileNavOpen: false,
      setTheme: (theme) => set({ theme }),
      toggleTheme: () =>
        set({ theme: get().theme === 'light' ? 'dark' : 'light' }),
      setLanguage: (language) => set({ language }),
      applyUserPreferences: (userId) => {
        const preference = get().userPreferences[userId]
        set({
          theme: preference?.theme ?? 'light',
          language: preference?.language ?? 'en',
        })
      },
      saveUserPreferences: (userId, preferences) => {
        const current = get().userPreferences[userId] ?? {
          theme: get().theme,
          language: get().language,
        }
        set({
          userPreferences: {
            ...get().userPreferences,
            [userId]: { ...current, ...preferences },
          },
        })
      },
      setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
      toggleMobileNav: () => set({ mobileNavOpen: !get().mobileNavOpen }),
    }),
    {
      name: 'sep.ui',
      partialize: (state) => ({
        theme: state.theme,
        language: state.language,
        userPreferences: state.userPreferences,
      }),
    },
  ),
)
