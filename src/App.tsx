import { QRCodeSVG } from 'qrcode.react'
import { useCallback, useEffect, useRef, useState } from 'react'
import styles from './App.module.css'
import { useCompanion } from './companion/useCompanion'
import { AudioClip } from './components/AudioClip'
import { BankruptEater } from './components/BankruptEater'
import { BeenaScene } from './components/BeenaScene'
import { Board } from './components/Board'
import { Celebration } from './components/Celebration'
import { ChanceCard } from './components/ChanceCard'
import { CoinFlight } from './components/CoinFlight'
import { CompanionThief } from './components/CompanionThief'
import { DuelScene } from './components/DuelScene'
import { IntroScene } from './components/IntroScene'
import { JailCell } from './components/JailCell'
import { JailScene } from './components/JailScene'
import { KnockbackScene } from './components/KnockbackScene'
import { LogoImage } from './components/LogoImage'
import { MegaWheelDemo } from './components/MegaWheelDemo'
import { QuestionCard } from './components/QuestionCard'
import { RevealQuestion } from './components/RevealQuestion'
import { SantaScene } from './components/SantaScene'
import { SetupScreen } from './components/SetupScreen'
import { ShieldScene } from './components/ShieldScene'
import { Shop } from './components/Shop'
import { TeamPanel } from './components/TeamPanel'
import { ThirtySecondsScene } from './components/ThirtySecondsScene'
import { TornadoWheelScene } from './components/TornadoWheelScene'
import { TransferScene } from './components/TransferScene'
import { TurnControls } from './components/TurnControls'
import { TurnWheel } from './components/TurnWheel'
import { useBackgroundMusic } from './components/useBackgroundMusic'
import { useSegmentLabel } from './components/useSegmentLabel'
import { VerdubbelindaScene } from './components/VerdubbelindaScene'
import { Wheel } from './components/Wheel'
import { gameConfig } from './config/game.config'
import type { WheelSegmentDef } from './config/types'
import { lastTile } from './data/board'
import { getChallenge } from './data/challenges'
import type { MessageKey } from './i18n'
import { useT } from './i18n/useT'
import { sfx } from './lib/sfx'
import { canTransfer } from './lib/teams'
import { canShop, useGameStore, type Turn } from './store/gameStore'

function BoardFireworks() {
  const [today, setToday] = useState(() => new Date())

  useEffect(() => {
    const midnight = new Date(today).setHours(24, 0, 0, 0)
    const timer = window.setTimeout(() => setToday(new Date()), midnight - Date.now())
    return () => window.clearTimeout(timer)
  }, [today])

  if (today.getMonth() !== 0 || today.getDate() !== 1) return null

  const bursts = [
    { left: '8%', top: '25%', color: '#ffda66' },
    { left: '89%', top: '56%', color: '#72ffdc' },
    { left: '56%', top: '4%', color: '#ff877b' },
    { left: '12%', top: '74%', color: '#72ffdc' },
    { left: '92%', top: '12%', color: '#ffda66' },
    { left: '36%', top: '38%', color: '#ff877b' },
  ]
  return (
    <div className={styles.fireworks} data-fireworks aria-hidden="true">
      {bursts.map((burst, index) => (
        <span key={burst.left} style={{ ...burst, animationDelay: `${index * 1.25}s` }} />
      ))}
    </div>
  )
}

export default function App() {
  const t = useT()
  const segmentLabel = useSegmentLabel()
  const {
    phase,
    board,
    teams,
    currentTeamIndex,
    duel,
    beena,
    ribbons,
    santa,
    advanceSanta,
    bigPawnTurns,
    jailedTeamIds,
    turn,
    startGame,
    roll,
    finishRoll,
    completeMove,
    advanceDuel,
    spinDuelWheel,
    continueDuel,
    answer,
    rerollQuestion,
    revealChanceCard,
    dismissChanceCard,
    completeDeferredTransfer,
    applyWheelSegment,
    finishKnockback,
    scatterTeams,
    stingVictim,
    finishBeena,
    endTurn,
    buyCosmetic,
    toggleCosmetic,
    buyItem,
    flattenPawn,
    resetGame,
  } = useGameStore()
  const currentTeam = teams[currentTeamIndex]
  const jailedTeams = teams.filter((team) => jailedTeamIds.includes(team.id))
  const pendingJailReveal =
    turn.step === 'chance' &&
    turn.chanceRevealed &&
    gameConfig.chanceCards.some(({ id, type }) => id === turn.chanceCardId && type === 'jail')
  const [shop, setShop] = useState<{ teamId: string; turn: Turn }>()
  // Money of the bankrupt team before it was wiped, and what the scoreboard shows while it is eaten.
  const [eaten, setEaten] = useState(0)
  const [shownMoney, setShownMoney] = useState<number>()
  // Companion app: a bankruptcy that only looks real, and money handed out from the phone.
  const [fakeBankrupt, setFakeBankrupt] = useState<{ teamId: string; money: number; key: number }>()
  const [fakeMoney, setFakeMoney] = useState<number>()
  const [gift, setGift] = useState<{ teamId: string; key: number }>()
  const [pawnThief, setPawnThief] = useState<{ teamId: string; key: number; pickedUp: boolean }>()
  const [megaWheelDemoKey, setMegaWheelDemoKey] = useState(0)
  const [fakeVerdubbelinda, setFakeVerdubbelinda] = useState<{ value: number; key: number }>()
  const [fakeShield, setFakeShield] = useState<{ teamName: string; key: number }>()
  const [fakeKnockback, setFakeKnockback] = useState(0)
  const [jailScene, setJailScene] = useState<{
    teamId: string
    key: number
    stage: 'building' | 'escort'
    pickedUp: boolean
  }>()
  const [thiefSoundActive, setThiefSoundActive] = useState(false)
  const [intro, setIntro] = useState(false)
  const [playerTransferReveal, setPlayerTransferReveal] = useState<{
    segmentId: string
    key: number
  }>()
  const [tornadoWheel, setTornadoWheel] = useState(false)
  const [vikingWheel, setVikingWheel] = useState(false)
  const [endingVikingStorm, setEndingVikingStorm] = useState(false)
  const [viking, setViking] = useState(0)
  const [vikingVisible, setVikingVisible] = useState(false)
  const [vikingHeadVisible, setVikingHeadVisible] = useState(false)
  const rainTailTimer = useRef<number | undefined>(undefined)
  useEffect(() => {
    if (!viking) return
    setVikingHeadVisible(true)
    if (vikingWheel) return
    setVikingVisible(true)
    sfx.rain()
    const timer = window.setTimeout(() => {
      setVikingHeadVisible(false)
      setVikingVisible(false)
      setVikingWheel(false)
      sfx.stopRain()
    }, 4200)
    return () => window.clearTimeout(timer)
  }, [viking])
  useEffect(() => {
    if (!tornadoWheel) return
    const timer = window.setTimeout(() => setViking((value) => value + 1), 2000)
    return () => window.clearTimeout(timer)
  }, [tornadoWheel])
  const [boardBusy, setBoardBusy] = useState(false)
  const [seconds, setSeconds] = useState(30)
  const drawSeconds = useRef(30)
  const [companionUrl, setCompanionUrl] = useState('http://localhost:5174')
  useEffect(() => {
    fetch('/api/companion/address')
      .then((response) => response.json())
      .then((data) => {
        if (typeof data.url === 'string') setCompanionUrl(data.url)
      })
      .catch(() => {})
  }, [])
  useEffect(() => {
    if (
      phase === 'playing' &&
      turn.step === 'postTile' &&
      turn.message?.startsWith('draw.') &&
      turn.message !== 'draw.result'
    ) {
      sfx.boom()
    }
  }, [phase, turn.step, turn.message])
  useEffect(() => {
    if (turn.step !== 'draw' || !turn.message) {
      drawSeconds.current = 30
      setSeconds(30)
      return
    }
    drawSeconds.current = 30
    setSeconds(30)
    const timer = window.setInterval(() => {
      const next = Math.max(0, drawSeconds.current - 1)
      drawSeconds.current = next
      setSeconds(next)
      if (next === 0) {
        window.clearInterval(timer)
        sfx.buzzer()
        useGameStore.setState({
          turn: { ...useGameStore.getState().turn, step: 'postTile', message: 'draw.timeout' },
        })
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [turn.step, turn.message])
  const challenge = turn.step === 'question' ? getChallenge(turn.questionId) : undefined
  const thirtySecondsActive = turn.step === '30seconds' && turn.thirtyStage === 'active'
  const duelBeforeWheel = Boolean(
    duel &&
    duel.stage !== 'wheelIntro' &&
    duel.stage !== 'wheelSpin' &&
    duel.stage !== 'wheelResult',
  )
  const skipSong = useBackgroundMusic(
    phase === 'playing' && !intro,
    challenge?.kind === 'music' || thiefSoundActive || vikingVisible || Boolean(duel),
    Boolean(santa),
    thirtySecondsActive || duelBeforeWheel,
  )
  useCompanion({
    santaBlocked: Boolean(
      intro ||
      boardBusy ||
      beena ||
      shop?.turn === turn ||
      pawnThief ||
      jailScene ||
      vikingVisible ||
      tornadoWheel ||
      playerTransferReveal ||
      megaWheelDemoKey ||
      fakeVerdubbelinda ||
      fakeShield ||
      fakeKnockback ||
      turn.knockback ||
      thiefSoundActive ||
      turn.transferPending ||
      turn.message?.startsWith('draw.') ||
      fakeBankrupt ||
      (turn.segmentId === 'bankrupt' && shownMoney !== undefined),
    ),
    onFakeBankrupt: (teamId, money) => {
      setFakeBankrupt({ teamId, money, key: Date.now() })
    },
    onGift: (teamId) => {
      setGift({ teamId, key: Date.now() })
    },
    onViking: () => {
      setViking((value) => value + 1)
    },
    onThief: (teamId) => {
      setPawnThief((current) => ({ teamId, key: (current?.key ?? 0) + 1, pickedUp: false }))
    },
    onMegaWheelDemo: () => setMegaWheelDemoKey((key) => key + 1),
    onVerdubbelinda: (value) => setFakeVerdubbelinda({ value, key: Date.now() }),
    onShield: (teamName) => setFakeShield({ teamName, key: Date.now() }),
    onKnockback: () => setFakeKnockback(Date.now()),
    onSkipSong: skipSong,
    // Also drops running scenes, sounds and timers, which live outside the store.
    onReset: () => window.location.reload(),
  })
  const shopAvailable = canShop(phase, turn.step) && !duel && !beena
  const beenaVictim = teams.find((team) => team.id === beena?.victimId)
  const wheelDef = (gameConfig.wheelSegments as Record<string, WheelSegmentDef | undefined>)[
    turn.segmentId ?? ''
  ]
  const earnedOnWheel =
    wheelDef?.type === 'jackpot' || (wheelDef?.type === 'money' && wheelDef.amount > 0)
  const coinSource =
    turn.step !== 'postTile'
      ? undefined
      : turn.message === 'turn.money'
        ? `[data-tile="${currentTeam?.position}"]`
        : earnedOnWheel
          ? '[data-turn-controls]'
          : undefined
  const awaitingWheel = turn.step === 'positiveWheel' || turn.step === 'negativeWheel'
  const wheelKind = awaitingWheel
    ? turn.step === 'positiveWheel'
      ? 'positive'
      : 'negative'
    : turn.transfer && (turn.segmentId === 'steal-player' || turn.segmentId === 'lose-player')
      ? turn.segmentId === 'steal-player'
        ? 'positive'
        : 'negative'
      : undefined
  const swapWheel = turn.step === 'swapWheel'
  const wheelVisible = swapWheel || Boolean(wheelKind)
  const namedTransfer = turn.transfer ?? turn.transferred
  const transferNames = namedTransfer && {
    player: namedTransfer.player,
    returnPlayer: namedTransfer.returnPlayer ?? '',
    from: teams.find((team) => team.id === namedTransfer.fromTeamId)?.name ?? '',
    to: teams.find((team) => team.id === namedTransfer.toTeamId)?.name ?? '',
  }
  const blockedDef = (gameConfig.wheelSegments as Record<string, WheelSegmentDef | undefined>)[
    turn.shieldBlock?.segmentId ?? ''
  ]
  const shieldBlock = turn.shieldBlock && {
    team: teams.find((team) => team.id === turn.shieldBlock?.teamId)?.name ?? '',
    result: blockedDef ? segmentLabel(blockedDef) : t('wheel.swap'),
  }

  const revealKey = (segmentId: string): MessageKey => {
    if (segmentId !== 'steal-player' && segmentId !== 'lose-player') return 'wheel.tornadoReveal'
    if (!canTransfer(teams, currentTeamIndex, segmentId)) return 'wheel.swapPlayerReveal'
    return segmentId === 'steal-player' ? 'wheel.stealPlayerReveal' : 'wheel.losePlayerReveal'
  }

  const handleWheelResult = (segmentId: string) => {
    const def = (gameConfig.wheelSegments as Record<string, WheelSegmentDef | undefined>)[segmentId]
    if (def?.type === 'steal-player' || def?.type === 'lose-player' || def?.type === 'tornado') {
      setPlayerTransferReveal({ segmentId, key: Date.now() })
      return
    }
    applyWheelSegment(segmentId)
    if (def?.type === 'bankrupt' && !useGameStore.getState().turn.shieldBlock) {
      setEaten(currentTeam.money)
      setShownMoney(currentTeam.money)
    }
  }

  useEffect(() => {
    if (turn.step === 'tornado') {
      setPlayerTransferReveal({ segmentId: 'tornado', key: Date.now() })
    }
  }, [turn])

  useEffect(() => {
    if (!playerTransferReveal) return
    sfx.boom()
    const timer = window.setTimeout(() => {
      const { segmentId } = playerTransferReveal
      setPlayerTransferReveal(undefined)
      const def = (gameConfig.wheelSegments as Record<string, WheelSegmentDef | undefined>)[
        segmentId
      ]
      if (def?.type === 'tornado') {
        setTornadoWheel(true)
        setVikingWheel(true)
        setEndingVikingStorm(false)
        setVikingVisible(true)
        setVikingHeadVisible(false)
        window.clearTimeout(rainTailTimer.current)
        sfx.rain()
      }
      applyWheelSegment(segmentId)
    }, 2200)
    return () => window.clearTimeout(timer)
  }, [playerTransferReveal, applyWheelSegment])

  const handleTornadoComplete = useCallback(
    (positions: number[]) => {
      scatterTeams(positions)
      setTornadoWheel(false)
      setEndingVikingStorm(true)
    },
    [scatterTeams],
  )

  const handleNewGame = () => {
    if (!window.confirm(t('app.newGameConfirm'))) return
    setShownMoney(undefined)
    resetGame()
  }

  // The bankruptcy scene may still be running; its amount must not stick to the next team.
  const handleEndTurn = () => {
    setShownMoney(undefined)
    endTurn()
  }

  const handleDismissChanceCard = () => {
    const card = gameConfig.chanceCards.find(({ id }) => id === turn.chanceCardId)
    if (card?.type === 'jail' && currentTeam) {
      const prisonExists = jailedTeamIds.some((teamId) => teamId !== currentTeam.id)
      setJailScene({
        teamId: currentTeam.id,
        key: Date.now(),
        stage: prisonExists ? 'escort' : 'building',
        pickedUp: false,
      })
    }
    if (card?.type === 'tornado') {
      setPlayerTransferReveal({ segmentId: 'tornado', key: Date.now() })
    }
    dismissChanceCard()
  }

  const handleRevealChanceCard = () => {
    const card = gameConfig.chanceCards.find(({ id }) => id === turn.chanceCardId)
    if (card?.type === 'bankrupt' && currentTeam) {
      setEaten(currentTeam.money)
      setShownMoney(currentTeam.money)
    }
    revealChanceCard()
  }

  const logo = (
    <img
      className={styles.logo}
      src={`${import.meta.env.BASE_URL}img/logo.png`}
      alt={t('app.title')}
    />
  )
  const title = (
    <h1 className={styles.title}>
      {phase === 'setup' ? (
        logo
      ) : (
        <button
          type="button"
          className={styles.logoButton}
          aria-label={t('app.newGame')}
          title={t('app.newGame')}
          onClick={handleNewGame}
        >
          {logo}
        </button>
      )}
      <JailCell
        teams={jailedTeams.filter((team) => !pendingJailReveal || team.id !== currentTeam?.id)}
        hiddenPawnTeamIds={jailScene ? [jailScene.teamId] : []}
        building={jailScene?.stage === 'building'}
        onBuilt={() =>
          setJailScene((current) =>
            current?.stage === 'building' ? { ...current, stage: 'escort' } : current,
          )
        }
      />
    </h1>
  )

  return (
    <div className={styles.app}>
      {phase !== 'playing' && <header className={styles.topbar}>{title}</header>}

      {phase === 'setup' && (
        <SetupScreen
          onStart={(setup) => {
            startGame(setup)
            setIntro(true)
          }}
        />
      )}
      {intro && <IntroScene onDone={() => setIntro(false)} />}

      {phase === 'playing' && currentTeam && (
        <main className={styles.game} inert={Boolean(intro || santa || beena)}>
          {title}
          <div className={styles.board} data-board>
            <BoardFireworks />
            <Board
              board={board}
              teams={teams}
              currentTeamId={currentTeam.id}
              move={turn.step === 'moving' ? turn.move : undefined}
              ribbons={ribbons}
              onMoveEnd={() => completeMove()}
              santaGift={santa?.stage === 'expanding'}
              onBusyChange={(busy) => {
                setBoardBusy(busy)
                if (boardBusy && !busy && santa?.stage === 'expanding') advanceSanta(santa)
              }}
              hiddenPawnTeamId={pawnThief?.pickedUp ? pawnThief.teamId : undefined}
              hiddenPawnTeamIds={[
                ...jailedTeamIds.filter(
                  (teamId) =>
                    (teamId !== jailScene?.teamId || Boolean(jailScene?.pickedUp)) &&
                    !(pendingJailReveal && teamId === currentTeam.id),
                ),
                ...(tornadoWheel ? teams.map((team) => team.id) : []),
              ]}
              bigPawnTeamIds={Object.keys(bigPawnTurns)}
              onPawnFlatten={flattenPawn}
            />
          </div>
          <aside className={`${styles.sidebar} ${wheelVisible ? styles.wheelSidebar : ''}`}>
            <TeamPanel
              teams={teams}
              currentTeamId={currentTeam.id}
              compact={wheelVisible}
              transfer={turn.transfer}
              shownMoney={
                shownMoney !== undefined
                  ? { teamId: currentTeam.id, amount: shownMoney }
                  : fakeBankrupt && fakeMoney !== undefined
                    ? { teamId: fakeBankrupt.teamId, amount: fakeMoney }
                    : undefined
              }
              onOpenShop={
                shopAvailable ? () => setShop({ teamId: currentTeam.id, turn }) : undefined
              }
            />
            {awaitingWheel && (
              <p className={styles.prompt}>
                {t(wheelKind === 'positive' ? 'turn.positiveWheel' : 'turn.negativeWheel')}
              </p>
            )}
            {wheelKind && (
              <TurnWheel
                key={wheelKind}
                kind={wheelKind}
                resolved={!awaitingWheel}
                onResult={handleWheelResult}
              />
            )}
            {swapWheel && (
              <>
                <p className={styles.prompt}>{t('turn.swapWheel')}</p>
                <Wheel
                  sidebar
                  segments={teams
                    .filter((team) => team.id !== currentTeam.id)
                    .map(({ id, name, color }) => ({
                      id,
                      label: name,
                      color: `color-mix(in srgb, ${color} 60%, black)`,
                      weight: 1,
                    }))}
                  onResult={({ id }) => applyWheelSegment(id)}
                />
              </>
            )}
            {!awaitingWheel && !swapWheel && (
              <TurnControls
                turn={turn}
                team={currentTeam}
                transferNames={transferNames}
                shieldBlock={shieldBlock}
                onRoll={() => {
                  if (!boardBusy) roll()
                }}
                onRollEnd={() => finishRoll()}
                onEndTurn={handleEndTurn}
              />
            )}
          </aside>
          {coinSource && <CoinFlight from={coinSource} teamId={currentTeam.id} />}
          <ThirtySecondsScene />
          {turn.step === 'moving' && turn.doubled && turn.roll !== undefined && (
            <VerdubbelindaScene value={(turn.firstRoll ?? 0) + turn.roll} />
          )}
          {fakeVerdubbelinda && (
            <VerdubbelindaScene
              key={fakeVerdubbelinda.key}
              value={fakeVerdubbelinda.value}
              onDone={() => setFakeVerdubbelinda(undefined)}
            />
          )}
          {(turn.knockback || fakeKnockback > 0) && (
            <KnockbackScene
              key={turn.knockback ? `reward-${turn.duelRewards?.queue.length}` : fakeKnockback}
              opponents={teams.filter(
                (team) => team.id !== (turn.knockback?.teamId ?? currentTeam.id),
              )}
              onDone={turn.knockback ? finishKnockback : () => setFakeKnockback(0)}
            />
          )}
          {fakeShield && (
            <ShieldScene
              key={fakeShield.key}
              teamName={fakeShield.teamName}
              attack={t('wheel.bankrupt')}
              onDone={() => setFakeShield(undefined)}
            />
          )}
          {turn.step === 'postTile' && shieldBlock && (
            <ShieldScene teamName={shieldBlock.team} attack={shieldBlock.result} />
          )}
          {turn.step === 'postTile' && wheelDef?.type === 'bankrupt' && (
            <BankruptEater teamId={currentTeam.id} money={eaten} onMoney={setShownMoney} />
          )}
          {turn.transfer && turn.step !== 'chance' && (
            <TransferScene
              key={`${turn.transfer.player}-${turn.transfer.fromTeamId}-${turn.transfer.toTeamId}`}
              teams={teams}
              transfer={turn.transfer}
              onComplete={completeDeferredTransfer}
              onThiefSoundChange={setThiefSoundActive}
            />
          )}
          {playerTransferReveal && (
            <div key={playerTransferReveal.key} className={styles.transferReveal} role="status">
              <h2>{t(revealKey(playerTransferReveal.segmentId))}</h2>
            </div>
          )}
          {tornadoWheel && <TornadoWheelScene teams={teams} onComplete={handleTornadoComplete} />}
          {fakeBankrupt && (
            <BankruptEater
              key={fakeBankrupt.key}
              teamId={fakeBankrupt.teamId}
              money={fakeBankrupt.money}
              onMoney={setFakeMoney}
              onDone={() => setFakeBankrupt(undefined)}
            />
          )}
          {gift && <CoinFlight key={gift.key} from="[data-board]" teamId={gift.teamId} />}
          {pawnThief && teams.find((team) => team.id === pawnThief.teamId) && (
            <CompanionThief
              key={pawnThief.key}
              team={teams.find((team) => team.id === pawnThief.teamId)!}
              onPickup={() =>
                setPawnThief((current) =>
                  current?.key === pawnThief.key ? { ...current, pickedUp: true } : current,
                )
              }
              onComplete={() =>
                setPawnThief((current) => (current?.key === pawnThief.key ? undefined : current))
              }
              onThiefSoundChange={setThiefSoundActive}
            />
          )}
          {jailScene?.stage === 'escort' && teams.find((team) => team.id === jailScene.teamId) && (
            <JailScene
              key={jailScene.key}
              team={teams.find((team) => team.id === jailScene.teamId)!}
              onPickup={() =>
                setJailScene((current) =>
                  current?.key === jailScene.key ? { ...current, pickedUp: true } : current,
                )
              }
              onComplete={() =>
                setJailScene((current) => (current?.key === jailScene.key ? undefined : current))
              }
            />
          )}
          {vikingVisible && (
            <div key={viking} className={styles.vikingStorm} aria-hidden="true">
              <div className={styles.rain} />
              {!vikingWheel && (
                <div className={styles.tornado}>
                  <img src={`${import.meta.env.BASE_URL}img/tornado.gif?run=${viking}`} alt="" />
                </div>
              )}
              {vikingHeadVisible && (
                <>
                  <div
                    className={styles.lightning}
                    onAnimationIteration={() => {
                      if (endingVikingStorm) {
                        setVikingHeadVisible(false)
                        setEndingVikingStorm(false)
                        sfx.stopThunder()
                        sfx.fadeRainOut(2000)
                        rainTailTimer.current = window.setTimeout(() => {
                          setVikingVisible(false)
                          setVikingWheel(false)
                          rainTailTimer.current = undefined
                        }, 2000)
                      } else {
                        sfx.thunder()
                      }
                    }}
                  >
                    <svg viewBox="0 0 1000 1000" preserveAspectRatio="none">
                      <g>
                        <path
                          className={styles.boltMain}
                          d="M170 0 145 118 188 138 125 248 166 235 95 390 132 413 77 552 120 530 42 710 86 595 20 615 77 552"
                        />
                        <path
                          className={styles.boltBranch}
                          d="m145 118-63 37 37 9 M125 248 53 287l45-4 M132 413 61 465l51-8 M86 595 27 658 M42 710 12 820 M166 235l54 5"
                        />
                        <path
                          className={styles.boltFine}
                          d="m53 287-25 43 M61 465l-34 48 M27 658l-20 38 M12 820l18 50"
                        />
                        <path
                          className={styles.boltMain}
                          d="m625 0 58 105-42 34 86 98-59 9 105 93-72 22 91 130-65-57 96 165-103-120-35 161-27-180-86-44 66-116-102-37 74-82-49-33 42-93-35-43z"
                        />
                        <path
                          className={styles.boltBranch}
                          d="m683 105 71-45-32 74 M727 237l87-22-53 53 M803 361l96-25-63 57 M828 534l-92 45 63 3 M710 699l-92 88 40-108 M581 555l-95 34 65 17"
                        />
                        <path
                          className={styles.boltFine}
                          d="m754 60 41-34 M814 215l49-41 M899 336l50-18 M736 579l-47 63 M618 787l-33 85"
                        />
                        <path
                          className={styles.boltMain}
                          d="M925 80 854 190 900 222 816 338 861 324 795 475 842 442 778 590 807 508 748 546 795 475"
                        />
                        <path
                          className={styles.boltBranch}
                          d="m854 190-71 16 40 18 M816 338l-72 52 47-8 M842 442l70 28-54 9 M807 508l-69 42 45-4 M778 590l-20 128"
                        />
                        <path
                          className={styles.boltFine}
                          d="m744 390-44 38 M912 470l28 52 M758 718l-42 55"
                        />
                      </g>
                    </svg>
                  </div>
                  <div className={styles.viking} onAnimationStart={() => sfx.thunder()}>
                    <img src={`${import.meta.env.BASE_URL}img/viking.gif?run=${viking}`} alt="" />
                  </div>
                </>
              )}
            </div>
          )}
          {shopAvailable && shop?.turn === turn && shop.teamId === currentTeam.id && (
            <Shop
              team={currentTeam}
              onBuy={buyCosmetic}
              onToggle={toggleCosmetic}
              onBuyItem={(id) => {
                buyItem(id)
                if (id === 'beena') setShop(undefined)
              }}
              onClose={() => setShop(undefined)}
            />
          )}
          {challenge?.kind === 'trivia' && (
            <QuestionCard
              key={challenge.question.id}
              question={challenge.question}
              teamName={currentTeam.name}
              onAnswered={answer}
              onReplace={() => rerollQuestion()}
            />
          )}
          {challenge?.kind === 'logo' && (
            <RevealQuestion
              key={challenge.logo.id}
              prompt={t('question.whichBrand')}
              media={<LogoImage logo={challenge.logo} />}
              answer={challenge.logo.title}
              teamName={currentTeam.name}
              onAnswered={answer}
            />
          )}
          {challenge?.kind === 'music' && (
            <RevealQuestion
              key={challenge.clip.id}
              prompt={t('question.whichSong')}
              detail={
                challenge.clip.variant === 'intro'
                  ? t('music.fragment.intro')
                  : challenge.clip.variant === 'outro'
                    ? t('music.fragment.outro')
                    : t('music.fragment.reversed')
              }
              media={
                <AudioClip
                  file={challenge.clip.file}
                  start={0}
                  duration={challenge.clip.duration}
                />
              }
              answer={`${challenge.clip.artist} – ${challenge.clip.title}`}
              teamName={currentTeam.name}
              onAnswered={answer}
            />
          )}
          {turn.step === 'chance' &&
            turn.chanceCardId &&
            (() => {
              const card = gameConfig.chanceCards.find(({ id }) => id === turn.chanceCardId)
              if (!card) return null
              const textKey = (
                card.type === 'all-money'
                  ? 'chance.allMoney'
                  : card.type === 'swap-last'
                    ? 'chance.swapLast'
                    : card.type === 'swap-first'
                      ? 'chance.swapFirst'
                      : card.type === 'start-money'
                        ? 'chance.start-money'
                        : `chance.${card.type}`
              ) as MessageKey
              return (
                <ChanceCard
                  card={card}
                  currencySymbol={gameConfig.economy.currencySymbol}
                  revealed={Boolean(turn.chanceRevealed)}
                  onReveal={handleRevealChanceCard}
                  onContinue={handleDismissChanceCard}
                  text={t(textKey)}
                  continueLabel={t('chance.continue')}
                  label={t('chance.title')}
                  onClaimFreeCosmetic={(id) => useGameStore.getState().claimFreeCosmetic(id)}
                />
              )
            })()}
        </main>
      )}

      {santa && <SantaScene scene={santa} finish={lastTile(board)} onAdvance={advanceSanta} />}

      {phase === 'playing' && beena && beenaVictim && (
        <BeenaScene
          key={beena.key}
          victim={beenaVictim}
          jailed={jailedTeamIds.includes(beenaVictim.id)}
          onSting={stingVictim}
          onDone={() => finishBeena()}
        />
      )}

      {phase === 'playing' && duel && (
        <DuelScene
          duel={duel}
          teams={teams}
          companionUrl={companionUrl}
          onAdvance={advanceDuel}
          onSpin={spinDuelWheel}
          onContinue={continueDuel}
        />
      )}

      {megaWheelDemoKey > 0 && (
        <MegaWheelDemo key={megaWheelDemoKey} onClose={() => setMegaWheelDemoKey(0)} />
      )}

      {phase === 'finished' && (
        <Celebration teams={teams} finish={lastTile(board)} onPlayAgain={resetGame} />
      )}
      {phase === 'playing' && (turn.step === 'draw' || turn.message?.startsWith('draw.')) && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 20,
            background: 'rgba(0,0,0,.72)',
            display: 'grid',
            placeItems: 'center',
            padding: '2rem',
          }}
        >
          <section
            style={{
              width: 'min(900px, 90vw)',
              maxHeight: '90vh',
              overflow: 'auto',
              borderRadius: '1.25rem',
              padding: '2rem',
              background: '#fff',
              color: '#222',
              display: 'grid',
              justifyItems: 'center',
              gap: '1rem',
              textAlign: 'center',
            }}
          >
            {!turn.message ? (
              <>
                <h1>Open de companion app om te tekenen</h1>
                <p>Start tekenen op de companion om het spel te beginnen.</p>
                <QRCodeSVG value={companionUrl} size={220} level="M" />
              </>
            ) : turn.message === 'draw.started' ? (
              <>
                <div style={{ fontSize: '5rem', fontWeight: 800 }}>{seconds}</div>
                <svg
                  viewBox="0 0 600 400"
                  role="img"
                  aria-label="Tekening"
                  style={{ width: '100%', maxHeight: '55vh', background: '#eee' }}
                >
                  <path
                    d={(turn.segmentId ?? '').replace(/[^ML\d, .-]/g, '')}
                    fill="none"
                    stroke="#222"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </>
            ) : (
              <h1>{t(turn.message)}</h1>
            )}
            {turn.step === 'draw' && (
              <button
                className="btn large"
                onClick={() =>
                  useGameStore.setState({
                    turn: { ...turn, step: 'postTile', message: 'draw.result' },
                  })
                }
              >
                Stop tekenen
              </button>
            )}
            {turn.step === 'postTile' && (
              <div>
                <button className="btn large" onClick={() => answer(true)}>
                  Correct
                </button>{' '}
                <button className="btn large" onClick={() => answer(false)}>
                  Incorrect
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
