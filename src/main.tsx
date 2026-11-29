import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { SettingsProvider } from '@/contexts/SettingsContext'
import { hideSplash } from '@/services/native'

// Never leave the launch screen up if loading settings stalls.
setTimeout(hideSplash, 4000)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SettingsProvider>
      <App />
    </SettingsProvider>
  </StrictMode>,
)
