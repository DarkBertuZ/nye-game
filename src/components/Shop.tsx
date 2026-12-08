import { useId, useLayoutEffect, useRef } from 'react'
import { gameConfig } from '../config/game.config'
import type { CosmeticId, CosmeticSlot } from '../config/types'
import { useT } from '../i18n/useT'
import { canBuy } from '../lib/shop'
import type { Team } from '../store/gameStore'
import { MoneyAmount } from './MoneyAmount'
import { PawnIcon } from './Pawn'
import styles from './Shop.module.css'

const slots: CosmeticSlot[] = ['head', 'face', 'skin']

interface ShopProps {
  team: Team
  onBuy: (id: CosmeticId) => void
  onToggle: (id: CosmeticId) => void
  onClose: () => void
}

export function Shop({ team, onBuy, onToggle, onClose }: ShopProps) {
  const t = useT()
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useId()
  const { pawn, color, equipped } = team
  const currency = gameConfig.economy.currencySymbol

  useLayoutEffect(() => {
    const element = dialog.current
    if (!element || element.open) return
    if (typeof element.showModal === 'function') element.showModal()
    else element.setAttribute('open', '')
  }, [])

  const close = () => {
    dialog.current?.close?.()
    onClose()
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={title}
      className={styles.shop}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return
        event.preventDefault()
        close()
      }}
    >
      <header className={styles.header}>
        <PawnIcon pawn={pawn} color={color} equipped={equipped} className={styles.preview} />
        <div>
          <h2 id={title}>{t('shop.title', { name: team.name })}</h2>
          <p>
            {t('shop.balance')} <MoneyAmount amount={team.money} />
          </p>
        </div>
        <button className="btn secondary" onClick={close}>
          {t('shop.close')}
        </button>
      </header>
      {slots.map((slot) => (
        <section className={styles.section} key={slot}>
          <h3>{t(`shop.slot.${slot}`)}</h3>
          <ul className={styles.items}>
            {gameConfig.shop.cosmetics
              .filter((def) => def.slot === slot)
              .map((def) => {
                const owned = team.cosmetics.includes(def.id)
                const active = equipped[slot] === def.id
                const name = t(`cosmetic.${def.id}`)
                const price = `${currency}${def.price}`
                const action = owned
                  ? t(active ? 'shop.unequip' : 'shop.equip')
                  : t('shop.buy', { price })
                return (
                  <li className={styles.item} key={def.id}>
                    <PawnIcon
                      pawn={pawn}
                      color={color}
                      equipped={{ ...equipped, [slot]: def.id }}
                      className={styles.itemPreview}
                    />
                    <div className={styles.itemDetails}>
                      <strong>{name}</strong>
                      {owned && <span>{t(active ? 'shop.active' : 'shop.owned')}</span>}
                      <button
                        className={`btn ${owned ? 'secondary' : ''}`}
                        disabled={!owned && !canBuy(team, def)}
                        aria-label={`${action}: ${name}`}
                        onClick={() => (owned ? onToggle(def.id) : onBuy(def.id))}
                      >
                        {action}
                      </button>
                    </div>
                  </li>
                )
              })}
          </ul>
        </section>
      ))}
    </dialog>
  )
}
