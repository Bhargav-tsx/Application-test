import { usePreferences } from '../context/PreferencesContext'
import Icon from './Icons'

export default function ThemeToggle() {
  const { theme, toggleTheme } = usePreferences()
  const dark = theme === 'dark'
  return (
    <button
      type="button"
      className="ghost icon-button"
      data-testid="theme-toggle"
      aria-label="Toggle dark theme"
      aria-pressed={dark}
      data-theme-current={theme}
      onClick={toggleTheme}
    >
      <Icon name={dark ? 'sun' : 'moon'} size={18} />
    </button>
  )
}
