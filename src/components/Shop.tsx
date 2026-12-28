import { useId, useLayoutEffect, useRef } from 'react'
import { gameConfig } from '../config/game.config'
import type { CosmeticId, CosmeticSlot, ItemId } from '../config/types'
import { useT } from '../i18n/useT'
import { canBuy, canBuyItem, hasItem } from '../lib/shop'
import type { Team } from '../store/gameStore'
import { MoneyAmount } from './MoneyAmount'
import { PawnIcon } from './Pawn'
import styles from './Shop.module.css'

const slots: CosmeticSlot[] = ['head', 'face', 'skin']

interface ShopProps {
  team: Team
  onBuy: (id: CosmeticId) => void
  onToggle: (id: CosmeticId) => void
  onBuyItem: (id: ItemId) => void
  onClose: () => void
}

export function Shop({ team, onBuy, onToggle, onBuyItem, onClose }: ShopProps) {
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
      <section className={styles.section}>
        <h3>{t('shop.items')}</h3>
        <ul className={styles.powerups}>
          {gameConfig.shop.items.map((def) => {
            const active = hasItem(team, def.id)
            const name = t(`item.${def.id}`)
            const action = active
              ? t('shop.itemActive')
              : t('shop.buy', { price: `${currency}${def.price}` })
            return (
              <li
                className={`${styles.powerup} ${active ? styles.powerupActive : ''}`}
                key={def.id}
              >
                <img
                  src={`${import.meta.env.BASE_URL}img/${def.id}.${def.id === 'beena' ? 'gif' : 'png'}`}
                  alt=""
                />
                <div className={styles.itemDetails}>
                  <strong>{name}</strong>
                  <span>{t(`item.${def.id}.info`)}</span>
                  <button
                    className="btn"
                    disabled={!canBuyItem(team, def)}
                    aria-label={`${action}: ${name}`}
                    onClick={() => {
                      onBuyItem(def.id)
                      if (def.id === 'knockback') close()
                    }}
                  >
                    {action}
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      </section>
      <section className={styles.section}>
        <h3>{t('shop.looks')}</h3>
        <div className={styles.looks}>
          {slots.map((slot) => (
            <div className={styles[slot]} key={slot}>
              <h4>{t(`shop.slot.${slot}`)}</h4>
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
            </div>
          ))}
        </div>
      </section>
    </dialog>
  )
}
