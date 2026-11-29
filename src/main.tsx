import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { SettingsProvider } from '@/contexts/SettingsContext'
import { hideSplash } from '@/services/native'
import { installErrorLog } from '@/services/errorLog'
import { Capacitor } from '@capacitor/core'

installErrorLog()

// Website only: offline support and "install as an app". The native apps never register it.
if (!Capacitor.isNativePlatform() && 'serviceWorker' in navigator && import.meta.env.PROD) {
  void import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }))
}

// Never leave the launch screen up if loading settings stalls.
setTimeout(hideSplash, 4000)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SettingsProvider>
      <App />
    </SettingsProvider>
  </StrictMode>,
)
