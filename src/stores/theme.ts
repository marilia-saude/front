import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'mm.theme'

function resolveInitial(): Theme {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as { state?: { theme?: Theme } }
      if (parsed.state?.theme === 'dark' || parsed.state?.theme === 'light') {
        return parsed.state.theme
      }
    }
  } catch {
    // ignora e usa o padrão
  }
  return 'light'
}

export function applyTheme(theme: Theme): void {
  const root = document.documentElement
  root.classList.toggle('dark', theme === 'dark')
  root.style.colorScheme = theme === 'dark' ? 'dark' : 'light'
}

/** Aplica o tema salvo antes da primeira renderização (evita flash). */
export function initTheme(): Theme {
  const theme = resolveInitial()
  applyTheme(theme)
  return theme
}

interface ThemeState {
  theme: Theme
  toggle: () => void
}

export const useTheme = create<ThemeState>()(
  persist(
    (set, get) => ({
      theme: typeof document === 'undefined' ? 'light' : initTheme(),
      toggle: () => {
        const next: Theme = get().theme === 'dark' ? 'light' : 'dark'
        applyTheme(next)
        set({ theme: next })
      },
    }),
    {
      name: STORAGE_KEY,
      onRehydrateStorage: () => (state) => {
        if (state) applyTheme(state.theme)
      },
    },
  ),
)
