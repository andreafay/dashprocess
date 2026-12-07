import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './index.css'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { applyTheme } from './lib/theme'

applyTheme(window.api.settings.initialTheme)
// The startup window shows only the sign-in panel; the rest of the window is see-through.
if (location.hash === '#startup') document.documentElement.classList.add('startup-window')
document.documentElement.lang = window.api.settings.initialLanguage ?? 'en'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
)
