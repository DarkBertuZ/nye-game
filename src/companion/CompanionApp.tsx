import { useEffect, useRef, useState, type PointerEvent } from 'react'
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
  const [unlocked, setUnlocked] = useState(false)
  const [showLogin, setShowLogin] = useState(false)
  const [pin, setPin] = useState('')
  const [duelTeamId, setDuelTeamId] = useState('')
  const [duelClientId] = useState(() => {
    const key = 'nye-duel-client-id'
    const existing = localStorage.getItem(key)
    if (existing) return existing
    const id = globalThis.crypto?.randomUUID?.() ?? `client-${Date.now()}-${Math.random()}`
    localStorage.setItem(key, id)
    return id
  })
  const [duelGuess, setDuelGuess] = useState('')
  const currency = gameConfig.economy.currencySymbol
  const requiredPin = gameConfig.companion.pin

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
  const duel = snapshot?.duel
  const music = snapshot?.music
  const selectedDuelTeam = duel?.teams.find((team) => team.id === duelTeamId)
  const hasAuthoritativeSnapshot = Boolean(status?.tvConnected && status.snapshot)
  useEffect(() => {
    if (duel?.id) {
      setDuelTeamId(localStorage.getItem(`nye-duel-team:${duel.id}`) ?? '')
      setDuelGuess('')
    } else if (hasAuthoritativeSnapshot) {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith('nye-duel-team:')) localStorage.removeItem(key)
      }
      setDuelTeamId('')
      setDuelGuess('')
    }
  }, [duel?.id, hasAuthoritativeSnapshot])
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
      <h1 className={styles.title}>
        {unlocked ? (
          t('companion.title')
        ) : (
          <img
            src={`${import.meta.env.BASE_URL}img/logo.png`}
            alt={t('app.title')}
            style={{
              display: 'block',
              width: 'min(18rem, 75vw)',
              height: 'auto',
              marginInline: 'auto',
            }}
          />
        )}
      </h1>
      {unlocked && (
        <p className={styles.status} data-online={Boolean(snapshot)} role="status">
          {statusText}
        </p>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <section className={styles.buttons}>
        {snapshot?.thirtySeconds &&
          ['active', 'scoring', 'result'].includes(snapshot.thirtySeconds.stage) &&
          snapshot.thirtySeconds.words && (
            <div className={styles.duelPanel}>
              <h2>30 seconds</h2>
              <ol>
                {snapshot.thirtySeconds.words.map((word) => (
                  <li key={word}>{word}</li>
                ))}
              </ol>
            </div>
          )}
        {can.draw && snapshot?.drawingStarted && snapshot.drawingWord && (
          <div
            style={{
              textAlign: 'center',
              padding: '1rem',
              borderRadius: '1rem',
              background: 'var(--panel)',
            }}
          >
            <p style={{ margin: 0 }}>{snapshot.drawingCategory}</p>
            <strong style={{ display: 'block', fontSize: '2rem' }}>{snapshot.drawingWord}</strong>
          </div>
        )}
        {snapshot?.step === 'draw' && snapshot.drawingStarted !== true && (
          <button
            type="button"
            className={styles.button}
            onClick={() => void send({ type: 'startDrawing' })}
          >
            Start tekenen
          </button>
        )}
        {can.start30Seconds && (
          <button
            type="button"
            className={styles.button}
            onClick={() => void send({ type: 'start30Seconds' })}
          >
            30 seconds
          </button>
        )}
        {!unlocked && !showLogin && (
          <button type="button" className={styles.button} onClick={() => setShowLogin(true)}>
            Inloggen
          </button>
        )}
        {!unlocked && showLogin && (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              if (Number(pin) === requiredPin) {
                setUnlocked(true)
                setError(undefined)
                setShowLogin(false)
              } else setError('Onjuiste pincode')
            }}
          >
            <input
              aria-label="Pincode"
              inputMode="numeric"
              type="password"
              value={pin}
              onChange={(event) => setPin(event.target.value)}
            />
            <button className={styles.button} type="submit">
              Inloggen
            </button>
          </form>
        )}
        {unlocked && (
          <>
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
              disabled={!can.viking}
              onClick={() => void send({ type: 'megaWheelDemo' })}
            >
              {t('companion.testMegaWheel')}
            </button>
            <button
              type="button"
              className={styles.button}
              disabled={!can.viking}
              onClick={() => void send({ type: 'viking' })}
            >
              Tornado
            </button>
            <button
              type="button"
              className={styles.button}
              disabled={!can.thief}
              onClick={() => void send({ type: 'thief' })}
            >
              Thief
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
              disabled={!can.viking}
              onClick={() => void send({ type: 'verdubbelinda' })}
            >
              {t('wheel.verdubbelinda')}
            </button>
            <button
              type="button"
              className={styles.button}
              disabled={!can.viking}
              onClick={() => void send({ type: 'shield' })}
            >
              {t('item.shield')}
            </button>
            <button
              type="button"
              className={styles.button}
              disabled={!can.viking}
              onClick={() => void send({ type: 'knockback' })}
            >
              {t('item.knockback')}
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
          </>
        )}
      </section>
      {(duel?.stage === 'join' || duel?.stage === 'question') && (
        <section className={styles.duelPanel}>
          <h2 className={styles.heading}>{t('duel.chooseTeam')}</h2>
          <ul className={styles.teams}>
            {duel.teams.map((team) => (
              <li key={team.id} className={styles.duelTeam} style={{ borderColor: team.color }}>
                <span className={styles.teamName}>{team.name}</span>
                {team.id === duelTeamId && team.joined ? (
                  <strong>{t('duel.teamJoined', { name: team.name })}</strong>
                ) : team.claimed && !team.claimable ? (
                  <span>{t('duel.teamUnavailable')}</span>
                ) : duelTeamId ? (
                  <span>{t('duel.alreadySelected')}</span>
                ) : (
                  <button
                    type="button"
                    className={styles.button}
                    style={{ backgroundColor: team.color }}
                    onClick={() => {
                      const lockKey = `nye-duel-team:${duel.id}`
                      const lockedTeamId = localStorage.getItem(lockKey)
                      if (lockedTeamId && lockedTeamId !== team.id) return
                      setDuelTeamId(team.id)
                      localStorage.setItem(lockKey, team.id)
                      void send({ type: 'joinDuelTeam', clientId: duelClientId, teamId: team.id })
                    }}
                  >
                    {team.claimed ? t('duel.reclaimTeam', { name: team.name }) : team.name}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {duel?.stage === 'question' && selectedDuelTeam?.joined && (
        <section className={styles.duelPanel}>
          <p>{duel.prompt}</p>
          <label className={styles.heading} htmlFor="duel-answer">
            {t('duel.enterGuess', { unit: duel.unit ?? '' })}
          </label>
          {selectedDuelTeam.answered ? (
            <p role="status">{t('duel.answerLocked')}</p>
          ) : (
            <form
              className={styles.duelForm}
              onSubmit={(event) => {
                event.preventDefault()
                const answer = Number(duelGuess)
                if (!Number.isSafeInteger(answer) || answer < 0 || answer > 1_000_000_000) return
                void send({
                  type: 'submitDuelAnswer',
                  clientId: duelClientId,
                  teamId: selectedDuelTeam.id,
                  answer,
                })
                setDuelGuess('')
              }}
            >
              <input
                id="duel-answer"
                type="number"
                min={0}
                max={1_000_000_000}
                step={1}
                inputMode="numeric"
                value={duelGuess}
                onChange={(event) => setDuelGuess(event.target.value)}
                required
              />
              <button type="submit" className={styles.button}>
                {t('duel.lockAnswer')}
              </button>
            </form>
          )}
        </section>
      )}
      {can.draw && snapshot?.drawingStarted && (
        <Canvas send={send} strokes={snapshot.drawingStrokes ?? ''} />
      )}

      {unlocked && (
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
                    onClick={() =>
                      void send({ type: 'addMoney', teamId: team.id, amount: -amount })
                    }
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
      )}
      {unlocked && (
        <section className={styles.music}>
          <h2 className={styles.heading}>
            {t('companion.music')}{' '}
            {music && (
              <span className={styles.musicLevel}>
                {music.muted
                  ? t('companion.musicMuted')
                  : t('companion.musicVolume', { volume: Math.round(music.volume * 100) })}
              </span>
            )}
          </h2>
          <button
            type="button"
            className={styles.button}
            disabled={snapshot?.phase !== 'playing'}
            onClick={() => void send({ type: 'skipSong', direction: 'previous' })}
          >
            {t('companion.previousSong')}
          </button>
          <button
            type="button"
            className={styles.button}
            disabled={snapshot?.phase !== 'playing'}
            onClick={() => void send({ type: 'skipSong', direction: 'next' })}
          >
            {t('companion.nextSong')}
          </button>
          <button
            type="button"
            className={styles.button}
            disabled={!music}
            onClick={() => void send({ type: 'changeMusicVolume', direction: 'down' })}
          >
            {t('companion.volumeDown')}
          </button>
          <button
            type="button"
            className={styles.button}
            disabled={!music}
            onClick={() => void send({ type: 'changeMusicVolume', direction: 'up' })}
          >
            {t('companion.volumeUp')}
          </button>
          <button
            type="button"
            className={`${styles.button} ${styles.mute}`}
            disabled={!music}
            onClick={() => void send({ type: 'muteMusic', muted: !music?.muted })}
          >
            {t(music?.muted ? 'companion.unmute' : 'companion.mute')}
          </button>
        </section>
      )}
      {unlocked && (
        <button
          type="button"
          className={`${styles.button} ${styles.danger}`}
          disabled={!snapshot}
          onClick={() => {
            if (window.confirm(t('companion.resetGameConfirm'))) void send({ type: 'resetGame' })
          }}
        >
          {t('companion.resetGame')}
        </button>
      )}
      {unlocked && (
        <button
          type="button"
          className={styles.button}
          onClick={() => {
            setUnlocked(false)
            setShowLogin(false)
            setPin('')
          }}
        >
          Uitloggen
        </button>
      )}
    </main>
  )
}

function Canvas({
  send,
  strokes,
}: {
  send: (command: CompanionCommand) => Promise<void>
  strokes: string
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const path = useRef(strokes)
  const pending = useRef('')
  const flushTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const flush = () => {
    if (flushTimer.current) clearTimeout(flushTimer.current)
    flushTimer.current = undefined
    if (!pending.current) return
    const strokes = pending.current
    pending.current = ''
    void send({ type: 'drawing', strokes })
  }
  const queue = (segment: string) => {
    // Keep each relay command under the protocol's 40 character limit.
    if (pending.current && pending.current.length + segment.length > 36) flush()
    pending.current += segment
    if (pending.current.length >= 30) flush()
    else if (!flushTimer.current) flushTimer.current = setTimeout(flush, 24)
  }
  useEffect(
    () => () => {
      if (flushTimer.current) clearTimeout(flushTimer.current)
    },
    [],
  )
  useEffect(() => {
    path.current = strokes
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, 600, 400)
    const parts = strokes.trim().split(' ')
    ctx.beginPath()
    for (const part of parts) {
      const [x, y] = part.slice(1).split(',').map(Number)
      if (part[0] === 'M') ctx.moveTo(x, y)
      else if (part[0] === 'L') ctx.lineTo(x, y)
    }
    ctx.lineWidth = 6
    ctx.lineCap = 'round'
    ctx.stroke()
  }, [strokes])
  const point = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = ref.current!,
      box = canvas.getBoundingClientRect()
    return {
      x: ((event.clientX - box.left) * canvas.width) / box.width,
      y: ((event.clientY - box.top) * canvas.height) / box.height,
    }
  }
  return (
    <>
      <button
        type="button"
        className={styles.button}
        onClick={() => {
          if (flushTimer.current) clearTimeout(flushTimer.current)
          flushTimer.current = undefined
          pending.current = ''
          path.current = ''
          ref.current?.getContext('2d')?.clearRect(0, 0, 600, 400)
          void send({ type: 'clearDrawing' })
        }}
      >
        Wissen
      </button>
      <canvas
        ref={ref}
        width={600}
        height={400}
        style={{ width: '100%', background: '#eee', touchAction: 'none' }}
        onPointerDown={(e) => {
          drawing.current = true
          const p = point(e)
          const segment = ` M${Math.round(p.x)},${Math.round(p.y)}`
          path.current += segment
          const ctx = ref.current!.getContext('2d')!
          ctx.beginPath()
          ctx.moveTo(p.x, p.y)
          queue(segment)
          ref.current!.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return
          const p = point(e)
          const segment = ` L${Math.round(p.x)},${Math.round(p.y)}`
          path.current += segment
          const ctx = ref.current!.getContext('2d')!
          ctx.lineWidth = 6
          ctx.lineCap = 'round'
          ctx.lineTo(p.x, p.y)
          ctx.stroke()
          queue(segment)
        }}
        onPointerUp={() => {
          drawing.current = false
          flush()
        }}
        onPointerCancel={() => {
          drawing.current = false
          flush()
        }}
      />
    </>
  )
}
