import { gameConfig } from '../config/game.config'
import type { EquippedCosmetics } from '../config/types'
import { PAWN_IDS } from '../data/pawns'
import { TEAM_PRESETS } from '../lib/setup'
import { PawnIcon } from './Pawn'

// Dev-only (`?preview=pawns`): every pawn with every hat, to judge the fit.
export function PawnPreview() {
  const outfits: { name: string; equipped?: EquippedCosmetics }[] = [
    { name: 'None' },
    ...gameConfig.shop.cosmetics.map(({ id, slot }) => ({ name: id, equipped: { [slot]: id } })),
    { name: 'All slots', equipped: { head: 'top-hat', face: 'sunglasses', skin: 'golden-pawn' } },
  ]
  return (
    <main style={{ height: '100%', padding: '1.5rem', overflow: 'auto' }}>
      <h1>Pawns × cosmetics</h1>
      <table style={{ borderSpacing: '1rem' }}>
        <thead>
          <tr>
            <th />
            {outfits.map(({ name }) => (
              <th key={name}>{name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PAWN_IDS.map((pawn, row) => (
            <tr key={pawn}>
              <th style={{ textAlign: 'right' }}>{pawn}</th>
              {outfits.map(({ name, equipped }) => (
                <td key={name}>
                  <PawnIcon
                    pawn={pawn}
                    equipped={equipped}
                    color={TEAM_PRESETS[row % TEAM_PRESETS.length].color}
                    className="preview-pawn"
                  />
                  <PawnIcon
                    pawn={pawn}
                    equipped={equipped}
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
