import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { api } from './ipc/api'
import { loadConfig } from './stores/config'
import './styles/tokens.css'
import './styles/base.css'
import './styles/components.css'

const report = (message: string) => {
  api.reportError(message).catch(console.error)
}
window.addEventListener('error', (e) => report(e.message))
window.addEventListener('unhandledrejection', (e) => report(String(e.reason)))
// Suppress the browser context menu; the app provides its own where it matters.
window.addEventListener('contextmenu', (e) => {
  const target = e.target as HTMLElement
  if (!target.closest('input, textarea')) e.preventDefault()
})

const params = new URLSearchParams(window.location.search)
const view = params.get('view') ?? 'settings'
const root = createRoot(document.getElementById('root')!)

loadConfig()
  .then(() =>
    root.render(
      <StrictMode>
        <App view={view} id={params.get('id') ?? ''} />
      </StrictMode>,
    ),
  )
  .catch((error) => {
    report(`startup: ${error}`)
    root.render(<p className="empty">Hearthdock could not load its settings.</p>)
  })
