import { useState } from 'react'
import styles from './App.module.css'
import type { WheelSegmentDef } from './config/types'
import { AudioClip } from './components/AudioClip'
import { BankruptEater } from './components/BankruptEater'
import { Board } from './components/Board'
import { Celebration } from './components/Celebration'
import { CoinFlight } from './components/CoinFlight'
import { FullscreenButton } from './components/FullscreenButton'
import { LanguageSelect } from './components/LanguageSelect'
import { LogoImage } from './components/LogoImage'
import { QuestionCard } from './components/QuestionCard'
import { RevealQuestion } from './components/RevealQuestion'
import { SetupScreen } from './components/SetupScreen'
import { Shop } from './components/Shop'
import { TeamPanel } from './components/TeamPanel'
import { TurnControls } from './components/TurnControls'
import { TurnWheel } from './components/TurnWheel'
import { useBackgroundMusic } from './components/useBackgroundMusic'
import { gameConfig } from './config/game.config'
import { LAST_TILE } from './data/board'
import { getChallenge } from './data/challenges'
import { MUSIC_CLIP_SECONDS } from './data/music'
import { useT } from './i18n/useT'
import { sfx } from './lib/sfx'
import { canShop, useGameStore, type Turn } from './store/gameStore'

export default function App() {
  const t = useT()
  const {
    phase,
    board,
    teams,
    currentTeamIndex,
    turn,
    startGame,
    roll,
    finishRoll,
    completeMove,
    answer,
    applyWheelSegment,
    endTurn,
    buyCosmetic,
    toggleCosmetic,
    resetGame,
  } = useGameStore()
  const currentTeam = teams[currentTeamIndex]
  const [shop, setShop] = useState<{ teamId: string; turn: Turn }>()
  // Money of the bankrupt team before it was wiped, and what the scoreboard shows while it is eaten.
  const [eaten, setEaten] = useState(0)
  const [shownMoney, setShownMoney] = useState<number>()
  const shopAvailable = canShop(phase, turn.step)
  const challenge = turn.step === 'question' ? getChallenge(turn.questionId) : undefined
  useBackgroundMusic(phase === 'playing', challenge?.kind === 'music')
  const wheelDef = (gameConfig.wheelSegments as Record<string, WheelSegmentDef | undefined>)[
    turn.segmentId ?? ''
  ]
  const earnedOnWheel = wheelDef?.type === 'money' && wheelDef.amount > 0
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
    : turn.transfer
      ? turn.segmentId === 'steal-player'
        ? 'positive'
        : 'negative'
      : undefined
  const transferNames = turn.transfer && {
    player: turn.transfer.player,
    from: teams.find((team) => team.id === turn.transfer?.fromTeamId)?.name ?? '',
    to: teams.find((team) => team.id === turn.transfer?.toTeamId)?.name ?? '',
  }

  const handleWheelResult = (segmentId: string) => {
    const def = (gameConfig.wheelSegments as Record<string, WheelSegmentDef | undefined>)[segmentId]
    if (def?.type === 'bankrupt') {
      setEaten(currentTeam.money)
      setShownMoney(currentTeam.money)
    }
    applyWheelSegment(segmentId)
    if (useGameStore.getState().turn.transfer) sfx.slide(gameConfig.animation.drawSettleMs / 1000)
  }

  const handleNewGame = () => {
    if (window.confirm(t('app.newGameConfirm'))) resetGame()
  }

  return (
    <div className={styles.app}>
      <header className={styles.topbar}>
        <h1 className={styles.title}>
          <img
            className={styles.logo}
            src={`${import.meta.env.BASE_URL}img/logo.png`}
            alt={t('app.title')}
          />
        </h1>
        <div className={styles.actions}>
          {phase !== 'setup' && (
            <button className="btn secondary" onClick={handleNewGame}>
              {t('app.newGame')}
            </button>
          )}
          <LanguageSelect />
          <FullscreenButton />
        </div>
      </header>

      {phase === 'setup' && <SetupScreen onStart={startGame} />}

      {phase === 'playing' && currentTeam && (
        <main className={styles.game}>
          <Board
            board={board}
            teams={teams}
            currentTeamId={currentTeam.id}
            move={turn.step === 'moving' ? turn.move : undefined}
            onMoveEnd={() => completeMove()}
          />
          <aside className={`${styles.sidebar} ${wheelKind ? styles.wheelSidebar : ''}`}>
            <TeamPanel
              teams={teams}
              currentTeamId={currentTeam.id}
              compact={Boolean(wheelKind)}
              transfer={turn.transfer}
              shownMoney={
                shownMoney === undefined
                  ? undefined
                  : { teamId: currentTeam.id, amount: shownMoney }
              }
            />
            {!wheelKind && (
              <p className={styles.turn} style={{ color: currentTeam.color }}>
                {t('app.turn', { name: currentTeam.name })}
              </p>
            )}
            {awaitingWheel && (
              <p className={styles.prompt}>
                {t(wheelKind === 'positive' ? 'turn.positiveWheel' : 'turn.negativeWheel')}
              </p>
            )}
            {wheelKind && (
              <TurnWheel
                key={wheelKind}
                kind={wheelKind}
                context={{ teams, teamIndex: currentTeamIndex }}
                resolved={!awaitingWheel}
                onResult={handleWheelResult}
              />
            )}
            {!awaitingWheel && (
              <TurnControls
                turn={turn}
                team={currentTeam}
                transferNames={transferNames}
                onRoll={() => roll()}
                onRollEnd={() => finishRoll()}
                onEndTurn={endTurn}
                onOpenShop={
                  shopAvailable ? () => setShop({ teamId: currentTeam.id, turn }) : undefined
                }
              />
            )}
          </aside>
          {coinSource && <CoinFlight from={coinSource} teamId={currentTeam.id} />}
          {turn.step === 'postTile' && wheelDef?.type === 'bankrupt' && (
            <BankruptEater teamId={currentTeam.id} money={eaten} onMoney={setShownMoney} />
          )}
          {shopAvailable && shop?.turn === turn && shop.teamId === currentTeam.id && (
            <Shop
              team={currentTeam}
              onBuy={buyCosmetic}
              onToggle={toggleCosmetic}
              onClose={() => setShop(undefined)}
            />
          )}
          {challenge?.kind === 'trivia' && (
            <QuestionCard
              key={challenge.question.id}
              question={challenge.question}
              teamName={currentTeam.name}
              onAnswered={answer}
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
              media={
                <AudioClip file={challenge.clip.file} start={0} duration={MUSIC_CLIP_SECONDS} />
              }
              answer={`${challenge.clip.artist} – ${challenge.clip.title}`}
              teamName={currentTeam.name}
              onAnswered={answer}
            />
          )}
        </main>
      )}

      {phase === 'finished' && (
        <main className={styles.center}>
          <Celebration />
          <h2 className={styles.headline}>
            {t('app.wins', { name: teams.find((team) => team.position === LAST_TILE)?.name ?? '' })}
          </h2>
          <TeamPanel teams={teams} />
          <button className="btn large" onClick={resetGame}>
            {t('app.playAgain')}
          </button>
        </main>
      )}
    </div>
  )
}
