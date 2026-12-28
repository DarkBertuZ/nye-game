import '@fontsource-variable/nunito'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { CursorTrail } from './components/CursorTrail'
import './index.css'

const root = createRoot(document.getElementById('root')!)
const preview = import.meta.env.DEV ? new URLSearchParams(location.search).get('preview') : null

// Dev-only previews: `?preview=pawns`, `?preview=logos` (logo review, see src/ReviewLogos.tsx).
if (preview === 'pawns') {
  void import('./components/PawnPreview').then(({ PawnPreview }) =>
    root.render(
      <StrictMode>
        <PawnPreview />
      </StrictMode>,
    ),
  )
} else if (preview === 'logos') {
  void import('./ReviewLogos').then(({ default: ReviewLogos }) =>
    root.render(
      <StrictMode>
        <ReviewLogos />
      </StrictMode>,
    ),
  )
} else {
  root.render(
    <StrictMode>
      <App />
      <CursorTrail />
    </StrictMode>,
  )
}
