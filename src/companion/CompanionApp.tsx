import { useEffect, useState } from 'react'
import { gameConfig } from '../config/game.config'
import { useT } from '../i18n/useT'
import styles from './CompanionApp.module.css'
import { COMMAND_PATH, EVENTS_PATH, type CompanionCommand } from './protocol'
import { availability, parseStatus, type CompanionStatus } from './snapshot'

const AMOUNTS = [100, 500, 1000]

// Phone panel of the companion app: secret buttons that influence the game on the TV.
export function CompanionApp() {
  const t = useT()
  const [status, setStatus] = useState<CompanionStatus>()
  const [online, setOnline] = useState(false)
  const [amount, setAmount] = useState(AMOUNTS[1])
  const [error, setError] = useState<string>()
  const currency = gameConfig.economy.currencySymbol

  useEffect(() => {
    const source = new EventSource(EVENTS_PATH)
    source.onopen = () => setOnline(true)
    source.onerror = () => setOnline(false)
    source.onmessage = (event: MessageEvent<string>) => {
      try {
        setStatus(parseStatus(JSON.parse(event.data)))
      } catch {
        // Ignore a garbled message; the next snapshot follows soon.
      }
    }
    return () => source.close()
  }, [])

  const send = async (command: CompanionCommand) => {
    setError(undefined)
    try {
      const response = await fetch(COMMAND_PATH, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(command),
      })
      if (!response.ok) {
        setError(t(response.status === 503 ? 'companion.tvOffline' : 'companion.failed'))
      }
    } catch {
      setError(t('companion.failed'))
    }
  }

  const snapshot = status?.tvConnected ? status.snapshot : undefined
  const can = availability(snapshot)
  const currentTeam = snapshot?.teams.find((team) => team.id === snapshot.currentTeamId)
  const statusText = !online
    ? t('companion.serverOffline')
    : !status?.tvConnected
      ? t('companion.tvOffline')
      : snapshot?.phase !== 'playing'
        ? t('companion.notPlaying')
        : [
            t('companion.tvConnected'),
            currentTeam && t('companion.turnOf', { name: currentTeam.name }),
            t('companion.tiles', { count: snapshot.tileCount }),
          ]
            .filter(Boolean)
            .join(' · ')

  return (
    <main className={styles.page}>
      <h1 className={styles.title}>{t('companion.title')}</h1>
      <p className={styles.status} data-online={Boolean(snapshot)} role="status">
        {statusText}
      </p>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <section className={styles.buttons}>
        <button
          type="button"
          className={styles.button}
          disabled={!can.rerollQuestion}
          onClick={() => void send({ type: 'rerollQuestion' })}
        >
          {t('companion.rerollQuestion')}
        </button>
        <button
          type="button"
          className={styles.button}
          disabled={!can.fakeBankrupt}
          onClick={() => void send({ type: 'fakeBankrupt' })}
        >
          {t('companion.fakeBankrupt')}
        </button>
        <button
          type="button"
          className={styles.button}
          disabled={!can.extendBoard}
          onClick={() => void send({ type: 'extendBoard' })}
        >
          {t('companion.extendBoard', { count: gameConfig.companion.extend.tiles })}
        </button>
        <button
          type="button"
          className={styles.button}
          aria-pressed={snapshot?.snakeTrapArmed ?? false}
          disabled={!can.snakeTrap}
          onClick={() => void send({ type: 'armSnakeTrap', armed: !snapshot?.snakeTrapArmed })}
        >
          {t(snapshot?.snakeTrapArmed ? 'companion.disarmSnakeTrap' : 'companion.armSnakeTrap')}
        </button>
      </section>

      <section className={styles.money}>
        <h2 className={styles.heading}>{t('companion.money')}</h2>
        <div className={styles.amounts} role="radiogroup" aria-label={t('companion.amount')}>
          {AMOUNTS.map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={value === amount}
              className={styles.amount}
              onClick={() => setAmount(value)}
            >
              {currency}
              {value}
            </button>
          ))}
        </div>
        <ul className={styles.teams}>
          {snapshot?.teams.map((team) => {
            const params = { amount: `${currency}${amount}`, name: team.name }
            return (
              <li key={team.id} className={styles.team} style={{ borderColor: team.color }}>
                <span className={styles.teamName}>{team.name}</span>
                <span className={styles.teamMoney}>
                  {currency}
                  {team.money}
                </span>
                <button
                  type="button"
                  className={styles.small}
                  aria-label={t('companion.take', params)}
                  disabled={!can.money}
                  onClick={() => void send({ type: 'addMoney', teamId: team.id, amount: -amount })}
                >
                  −
                </button>
                <button
                  type="button"
                  className={styles.small}
                  aria-label={t('companion.give', params)}
                  disabled={!can.money}
                  onClick={() => void send({ type: 'addMoney', teamId: team.id, amount })}
                >
                  +
                </button>
              </li>
            )
          })}
        </ul>
      </section>
    </main>
  )
}
