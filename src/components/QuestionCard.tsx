import { useState } from 'react'
import type { Question } from '../data/questions'
import { useT } from '../i18n/useT'
import { AudioClip } from './AudioClip'
import styles from './QuestionCard.module.css'

interface QuestionCardProps {
  question: Question
  teamName: string
  onAnswered: (correct: boolean) => void
}

export function QuestionCard({ question, teamName, onAnswered }: QuestionCardProps) {
  const t = useT()
  const [picked, setPicked] = useState<number | null>(null)
  const answered = picked !== null

  const choiceClass = (i: number) => {
    if (answered && i === question.answerIndex) return `${styles.choice} ${styles.correct}`
    if (answered && i === picked) return `${styles.choice} ${styles.wrong}`
    return styles.choice
  }

  return (
    <div className={styles.overlay}>
      <div className={styles.card}>
        <p className="muted">{t('question.forTeam', { name: teamName })}</p>
        <h2 className={styles.text}>{question.text}</h2>
        {question.audio && <AudioClip {...question.audio} />}
        <div className={styles.choices}>
          {question.choices.map((choice, i) => (
            <button
              key={choice}
              className={choiceClass(i)}
              disabled={answered}
              onClick={() => setPicked(i)}
            >
              {choice}
            </button>
          ))}
        </div>
        {answered && (
          <button className="btn large" onClick={() => onAnswered(picked === question.answerIndex)}>
            {t('question.continue')}
          </button>
        )}
      </div>
    </div>
  )
}
