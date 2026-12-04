import { useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'

const KEY = 'theme'

/// The user's choice, or the system setting until they make one.
export function initialTheme(): Theme {
  const stored = localStorage.getItem(KEY)
  if (stored === 'light' || stored === 'dark') return stored
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark')
}

export function useTheme() {
  const [theme, setTheme] = useState(initialTheme)
  useEffect(() => applyTheme(theme), [theme])
  const choose = (next: Theme) => {
    localStorage.setItem(KEY, next)
    setTheme(next)
  }
  return [theme, choose] as const
}
