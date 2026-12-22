import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { CompanionApp } from './CompanionApp'
import '@fontsource-variable/nunito'
import './companion.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CompanionApp />
  </StrictMode>,
)
