import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { testQuestions } from '../data/testData'
import { QuestionCard } from './QuestionCard'

const samples = testQuestions.filter((question) => question.category === 'geography')

it.each(samples)('shows $image.kind and grades the selected choice on continue', (question) => {
  const answer = vi.fn()
  render(
    <QuestionCard question={question} teamName="Team" onAnswered={answer} onReplace={vi.fn()} />,
  )
  expect(screen.getByRole('img', { name: question.image.alt })).toHaveAttribute(
    'src',
    question.image.file,
  )
  const correct = question.image.kind !== 'flag'
  const index = correct ? question.answerIndex : (question.answerIndex + 1) % 4
  fireEvent.click(screen.getByText(question.choices[index]))
  expect(answer).not.toHaveBeenCalled()
  expect(screen.getByText(question.choices[question.answerIndex])).toBeDisabled()
  fireEvent.click(screen.getByText('Verder'))
  expect(answer).toHaveBeenCalledWith(correct)
})

it('starts in Dutch and toggles to English and back with the flag, keeping the picked answer', () => {
  const question = testQuestions[0]
  const nl = question.nl!
  const answer = vi.fn()
  render(
    <QuestionCard question={question} teamName="Team" onAnswered={answer} onReplace={vi.fn()} />,
  )
  expect(screen.getByRole('heading')).toHaveTextContent(nl.text)
  const flag = screen.getByRole('button', { name: 'Toon de originele Engelse vraag' })
  fireEvent.click(flag)
  expect(screen.getByRole('heading')).toHaveTextContent(question.text)
  fireEvent.click(screen.getByText(question.choices[question.answerIndex]))
  fireEvent.click(flag)
  expect(screen.getByText(nl.choices[question.answerIndex])).toBeDisabled()
  fireEvent.click(screen.getByText('Verder'))
  expect(answer).toHaveBeenCalledWith(true)
})

it('shows no flag on questions that are already Dutch', () => {
  render(
    <QuestionCard question={samples[0]} teamName="Team" onAnswered={vi.fn()} onReplace={vi.fn()} />,
  )
  expect(screen.queryByRole('button', { name: 'Toon de originele Engelse vraag' })).toBeNull()
})

it('offers a replacement without grading a missing image', () => {
  const answer = vi.fn()
  const replace = vi.fn()
  render(
    <QuestionCard question={samples[0]} teamName="Team" onAnswered={answer} onReplace={replace} />,
  )
  fireEvent.error(screen.getByRole('img'))
  expect(screen.getByRole('alert')).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Andere vraag' }))
  expect(replace).toHaveBeenCalledOnce()
  expect(answer).not.toHaveBeenCalled()
})
