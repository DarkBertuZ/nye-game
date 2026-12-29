import { useState, type ReactNode } from 'react'
import { useT } from '../i18n/useT'
import styles from './QuestionCard.module.css'

interface RevealQuestionProps {
  prompt: string
  detail?: string
  media: ReactNode
  answer: string
  teamName: string
  onAnswered: (correct: boolean) => void
}

// The host reads the answer out of the media; "Show answer" then reveals it and the host judges it.
export function RevealQuestion({
  prompt,
  detail,
  media,
  answer,
  teamName,
  onAnswered,
}: RevealQuestionProps) {
  const t = useT()
  const [revealed, setRevealed] = useState(false)

  return (
    <div className={styles.overlay}>
      <div className={styles.card}>
        <p className="muted">{t('question.forTeam', { name: teamName })}</p>
        <h2 className={styles.text}>{prompt}</h2>
        {detail && <p className="muted">{detail}</p>}
        {media}
        {revealed ? (
          <>
            <p className={styles.answer}>{answer}</p>
            <div className={styles.choices}>
              <button
                className={`${styles.choice} ${styles.correct}`}
                onClick={() => onAnswered(true)}
              >
                {t('question.correct')}
              </button>
              <button
                className={`${styles.choice} ${styles.wrong}`}
                onClick={() => onAnswered(false)}
              >
                {t('question.wrong')}
              </button>
            </div>
          </>
        ) : (
          <button className="btn large" onClick={() => setRevealed(true)}>
            {t('question.showAnswer')}
          </button>
        )}
      </div>
    </div>
  )
}
