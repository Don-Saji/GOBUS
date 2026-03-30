'use client'

import { useEffect } from 'react'
import { useBookingStore } from '@/lib/store'

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { theme, setTheme } = useBookingStore()

  useEffect(() => {
    const saved = localStorage.getItem('gobus-theme') as 'light' | 'dark' | null
    if (saved) {
      setTheme(saved)
    } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
      setTheme('dark')
    }
  }, [setTheme])

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'dark') {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
    localStorage.setItem('gobus-theme', theme)
  }, [theme])

  return <>{children}</>
}
