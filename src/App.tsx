import { useState } from 'react'
import styles from './App.module.css'
import { Board } from './components/Board'
import { FullscreenButton } from './components/FullscreenButton'
import { QuestionCard } from './components/QuestionCard'
import { TeamPanel } from './components/TeamPanel'
import { Wheel } from './components/Wheel'
import { LAST_TILE, tiles } from './data/board'
import { questions, type Question } from './data/questions'
import { MAX_TEAMS, useGameStore } from './store/gameStore'

const WHEEL_VALUES = [1, 2, 3, 4, 5, 6]
const TEAM_COUNTS = Array.from({ length: MAX_TEAMS - 1 }, (_, i) => i + 2)

const randomQuestion = () => questions[Math.floor(Math.random() * questions.length)]

export default function App() {
  const {
    phase,
    teams,
    currentTeamIndex,
    startGame,
    moveCurrentTeam,
    addScore,
    nextTurn,
    resetGame,
  } = useGameStore()
  const [question, setQuestion] = useState<Question | null>(null)
  const currentTeam = teams[currentTeamIndex]

  const handleSpin = (steps: number) => {
    const landedOn = moveCurrentTeam(steps)
    if (tiles[landedOn].kind === 'question') setQuestion(randomQuestion())
    else nextTurn()
  }

  const handleAnswered = (correct: boolean) => {
    if (correct) addScore(currentTeam.id, 1)
    setQuestion(null)
    nextTurn()
  }

  const handleNewGame = () => {
    if (window.confirm('Start a new game? Current progress will be lost.')) {
      setQuestion(null)
      resetGame()
    }
  }

  return (
    <div className={styles.app}>
      <header className={styles.topbar}>
        <h1 className={styles.title}>NYE Game</h1>
        <div className={styles.actions}>
          {phase !== 'setup' && (
            <button className="btn secondary" onClick={handleNewGame}>
              New game
            </button>
          )}
          <FullscreenButton />
        </div>
      </header>

      {phase === 'setup' && (
        <main className={styles.center}>
          <h2 className={styles.headline}>How many teams?</h2>
          <div className={styles.row}>
            {TEAM_COUNTS.map((count) => (
              <button key={count} className="btn large" onClick={() => startGame(count)}>
                {count}
              </button>
            ))}
          </div>
        </main>
      )}

      {phase === 'playing' && currentTeam && (
        <main className={styles.game}>
          <Board teams={teams} />
          <aside className={styles.sidebar}>
            <TeamPanel teams={teams} currentTeamId={currentTeam.id} />
            <p className={styles.turn} style={{ color: currentTeam.color }}>
              Team {currentTeam.name}'s turn
            </p>
            <Wheel values={WHEEL_VALUES} disabled={question !== null} onResult={handleSpin} />
          </aside>
          {question && (
            <QuestionCard
              key={question.id}
              question={question}
              teamName={currentTeam.name}
              onAnswered={handleAnswered}
            />
          )}
        </main>
      )}

      {phase === 'finished' && (
        <main className={styles.center}>
          <h2 className={styles.headline}>
            Team {teams.find((team) => team.position === LAST_TILE)?.name} wins!
          </h2>
          <TeamPanel teams={teams} />
          <button className="btn large" onClick={resetGame}>
            Play again
          </button>
        </main>
      )}
    </div>
  )
}
