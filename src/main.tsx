import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'

const root = createRoot(document.getElementById('root')!)

// Dev-only previews, e.g. `?preview=pawns`.
if (import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'pawns') {
  void import('./components/PawnPreview').then(({ PawnPreview }) =>
    root.render(
      <StrictMode>
        <PawnPreview />
      </StrictMode>,
    ),
  )
} else {
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
