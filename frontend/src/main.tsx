import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import '@fontsource-variable/nunito'
import './styles.css'
import './studio.css'
import './practice.css'
import { browserEdition } from './lib/tutor'

async function boot() {
  if (browserEdition) {
    const { startSync } = await import('./browser/sync')
    await startSync()
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode><BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><App /></BrowserRouter></StrictMode>,
  )
}
void boot()

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(error => console.warn('Service worker registration failed', error))
  })
}
