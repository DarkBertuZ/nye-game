import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// import.meta.env.DEV is false in a production build, so the review page is tree-shaken out.
const Root =
  import.meta.env.DEV && location.search.includes('review=logos')
    ? lazy(() => import('./ReviewLogos.tsx'))
    : App

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense>
      <Root />
    </Suspense>
  </StrictMode>,
)
