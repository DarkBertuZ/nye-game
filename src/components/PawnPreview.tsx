import { HAT_IDS, PAWN_IDS } from '../data/pawns'
import { TEAM_PRESETS } from '../lib/setup'
import { PawnIcon } from './Pawn'

// Dev-only (`?preview=pawns`): every pawn with every hat, to judge the fit.
export function PawnPreview() {
  const hats = [undefined, ...HAT_IDS]
  return (
    <main style={{ height: '100%', padding: '1.5rem', overflow: 'auto' }}>
      <h1>Pawns × hats</h1>
      <table style={{ borderSpacing: '1rem' }}>
        <thead>
          <tr>
            <th />
            {hats.map((hat) => (
              <th key={hat ?? 'none'}>{hat ?? '—'}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PAWN_IDS.map((pawn, row) => (
            <tr key={pawn}>
              <th style={{ textAlign: 'right' }}>{pawn}</th>
              {hats.map((hat) => (
                <td key={hat ?? 'none'}>
                  <PawnIcon
                    pawn={pawn}
                    hat={hat}
                    color={TEAM_PRESETS[row % TEAM_PRESETS.length].color}
                    className="preview-pawn"
                  />
                  <PawnIcon
                    pawn={pawn}
                    hat={hat}
                    color={TEAM_PRESETS[row % TEAM_PRESETS.length].color}
                    className="preview-pawn-small"
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <style>{`
        .preview-pawn { width: 6rem; height: 10.6rem; background: #ffffff10; border-radius: 0.5rem; }
        .preview-pawn-small { width: 2.2rem; height: 3.9rem; margin-left: 0.5rem; }
      `}</style>
    </main>
  )
}
