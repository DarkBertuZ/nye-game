import { useState } from 'react'
import type { TriviaQuestion } from '../data/questions'
import { useT } from '../i18n/useT'
import styles from './QuestionCard.module.css'

interface QuestionCardProps {
  question: TriviaQuestion
  teamName: string
  onAnswered: (correct: boolean) => void
  onReplace: () => void
}

export function QuestionCard({ question, teamName, onAnswered, onReplace }: QuestionCardProps) {
  const t = useT()
  const [picked, setPicked] = useState<number | null>(null)
  const [imageFailed, setImageFailed] = useState(false)
  const [english, setEnglish] = useState(false)
  const { image, nl } = question
  const { text, choices } = nl && !english ? nl : question
  const answered = picked !== null

  const choiceClass = (i: number) => {
    if (answered && i === question.answerIndex) return `${styles.choice} ${styles.correct}`
    if (answered && i === picked) return `${styles.choice} ${styles.wrong}`
    return styles.choice
  }

  return (
    <div className={styles.overlay}>
      <div className={styles.card} data-image={image?.kind}>
        {nl && (
          <button
            className={styles.translate}
            aria-label={t('question.showEnglish')}
            aria-pressed={english}
            title={t('question.showEnglish')}
            onClick={() => setEnglish(!english)}
          >
            <img src="/img/geography/flag-gb.svg" alt="" />
          </button>
        )}
        <p className="muted">{t('question.forTeam', { name: teamName })}</p>
        <p className={styles.category}>{t(`tile.trivia-${question.category}`)}</p>
        <h2 className={styles.text}>{text}</h2>
        {image && !imageFailed && (
          <img
            className={styles.image}
            src={image.file}
            alt={image.alt}
            onError={() => setImageFailed(true)}
          />
        )}
        {imageFailed ? (
          <>
            <p role="alert">{t('question.imageError')}</p>
            <button className="btn large" onClick={onReplace}>
              {t('question.another')}
            </button>
          </>
        ) : (
          <div className={styles.choices}>
            {choices.map((choice, i) => (
              <button
                key={i}
                className={choiceClass(i)}
                disabled={answered}
                onClick={() => setPicked(i)}
              >
                {choice}
              </button>
            ))}
          </div>
        )}
        {(answered || image) && !imageFailed && (
          <button
            className="btn large"
            disabled={!answered}
            onClick={() => onAnswered(picked === question.answerIndex)}
          >
            {t('question.continue')}
          </button>
        )}
      </div>
    </div>
  )
}
