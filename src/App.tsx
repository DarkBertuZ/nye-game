import styles from './App.module.css'
import { gameConfig } from './config/game.config'
import type { WheelSegmentDef } from './config/types'
import { AudioClip } from './components/AudioClip'
import { Board } from './components/Board'
import { Celebration } from './components/Celebration'
import { CoinFlight } from './components/CoinFlight'
import { FullscreenButton } from './components/FullscreenButton'
import { LanguageSelect } from './components/LanguageSelect'
import { LogoImage } from './components/LogoImage'
import { QuestionCard } from './components/QuestionCard'
import { RevealQuestion } from './components/RevealQuestion'
import { SetupScreen } from './components/SetupScreen'
import { TeamPanel } from './components/TeamPanel'
import { TurnControls } from './components/TurnControls'
import { TurnWheel } from './components/TurnWheel'
import { useBackgroundMusic } from './components/useBackgroundMusic'
import { LAST_TILE } from './data/board'
import { getChallenge } from './data/challenges'
import { MUSIC_CLIP_SECONDS } from './data/music'
import { useT } from './i18n/useT'
import { useGameStore } from './store/gameStore'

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
    resetGame,
  } = useGameStore()
  const currentTeam = teams[currentTeamIndex]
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
          <aside className={styles.sidebar}>
            <TeamPanel teams={teams} currentTeamId={currentTeam.id} />
            <p className={styles.turn} style={{ color: currentTeam.color }}>
              {t('app.turn', { name: currentTeam.name })}
            </p>
            {(turn.step === 'positiveWheel' || turn.step === 'negativeWheel') && (
              <>
                <p className={styles.prompt}>
                  {t(turn.step === 'positiveWheel' ? 'turn.positiveWheel' : 'turn.negativeWheel')}
                </p>
                <TurnWheel
                  key={turn.step}
                  kind={turn.step === 'positiveWheel' ? 'positive' : 'negative'}
                  onResult={applyWheelSegment}
                />
              </>
            )}
            {turn.step !== 'positiveWheel' && turn.step !== 'negativeWheel' && (
              <TurnControls
                turn={turn}
                team={currentTeam}
                onRoll={() => roll()}
                onRollEnd={() => finishRoll()}
                onEndTurn={endTurn}
              />
            )}
          </aside>
          {coinSource && <CoinFlight from={coinSource} teamId={currentTeam.id} />}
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
