import { useState } from 'react'
import { LogoImage } from './components/LogoImage'
import { allLogos } from './data/logos'
import { excludedLogos } from './data/logo-excluded'

// Dev-only (?preview=logos): tick the logos that show their brand name or are unrecognisable,
// then paste the output into src/data/logo-excluded.ts.
export default function ReviewLogos() {
  const [excluded, setExcluded] = useState(new Set(excludedLogos))
  const toggle = (slug: string) =>
    setExcluded((prev) => {
      const next = new Set(prev)
      if (!next.delete(slug)) next.add(slug)
      return next
    })
  const output = `export const excludedLogos: string[] = ${JSON.stringify([...excluded].sort(), null, 2)}\n`

  return (
    <main style={{ padding: '1rem' }}>
      <p>
        {allLogos.length - excluded.size} usable of {allLogos.length}
      </p>
      <div
        style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, 12rem)', gap: '1rem' }}
      >
        {allLogos.map((logo) => (
          <label
            key={logo.slug}
            style={{ display: 'grid', justifyItems: 'center', gap: '0.25rem' }}
          >
            <div style={{ width: '8rem', opacity: excluded.has(logo.slug) ? 0.3 : 1 }}>
              <LogoImage logo={logo} />
            </div>
            <span>
              <input
                type="checkbox"
                checked={excluded.has(logo.slug)}
                onChange={() => toggle(logo.slug)}
              />{' '}
              unusable
            </span>
          </label>
        ))}
      </div>
      <textarea readOnly value={output} rows={12} style={{ width: '100%', marginTop: '1rem' }} />
    </main>
  )
}
