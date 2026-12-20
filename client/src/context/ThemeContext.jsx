import { createContext, useContext, useLayoutEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'

const ThemeContext = createContext(null)
export const useTheme = () => useContext(ThemeContext)

export function ThemeProvider({ children }) {
  const [theme, setMode] = useState(document.documentElement.dataset.theme)

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.removeProperty('background-color')
    document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#0F172A' : '#F8FAFC'
  }, [theme])

  function setTheme(mode) {
    setMode(mode)
    try { localStorage.setItem('dataclean.theme', mode) } catch { /* Storage is optional. */ }
  }

  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>
}

export function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const next = theme === 'dark' ? 'light' : 'dark'
  const Icon = next === 'dark' ? Moon : Sun
  const label = `Switch to ${next} mode`
  return (
    <button className="icon-button" title={label} aria-label={label} onClick={() => setTheme(next)}>
      <Icon size={20} />
    </button>
  )
}
