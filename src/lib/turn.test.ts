import { describe, expect, it } from 'vitest'
import { gameConfig } from '../config/game.config'
import type { Tile } from '../config/types'
import type { TriviaCategory } from '../data/questions'
import {
  applyWheelEffect,
  movePosition,
  pickQuestion,
  questionPool,
  resolveLanding,
  rollDie,
  segmentLabel,
  walkPath,
  wheelEntries,
} from './turn'

describe('movePosition', () => {
  it('clamps to the board in both directions', () => {
    expect(movePosition(10, 4, 49)).toBe(14)
    expect(movePosition(47, 6, 49)).toBe(49)
    expect(movePosition(2, -5, 49)).toBe(0)
  })
})

describe('walkPath', () => {
  it('lists every tile from the start to the destination', () => {
    expect(walkPath(10, 4, 49)).toEqual([10, 11, 12, 13, 14])
    expect(walkPath(10, -3, 49)).toEqual([10, 9, 8, 7])
  })

  it('stops at the start and the finish', () => {
    expect(walkPath(47, 6, 49)).toEqual([47, 48, 49])
    expect(walkPath(1, -3, 49)).toEqual([1, 0])
    expect(walkPath(0, -1, 49)).toEqual([0])
  })
})

describe('rollDie', () => {
  it('maps rng to the configured range', () => {
    const die = { min: 1, max: 6 }
    expect(rollDie(die, () => 0)).toBe(1)
    expect(rollDie(die, () => 0.5)).toBe(4)
    expect(rollDie(die, () => 0.999)).toBe(6)
  })
})

describe('resolveLanding', () => {
  const land = (tile: Tile) => resolveLanding(tile, gameConfig)

  it('resolves every tile type', () => {
    expect(land({ index: 49, type: 'finish' })).toEqual({ kind: 'finish' })
    expect(land({ index: 4, type: 'ladder', target: 14 })).toEqual({ kind: 'jump', to: 14 })
    expect(land({ index: 17, type: 'snake', target: 7 })).toEqual({ kind: 'jump', to: 7 })
    expect(land({ index: 5, type: 'money' })).toEqual({
      kind: 'money',
      amount: gameConfig.economy.moneyTileReward,
    })
    expect(land({ index: 1, type: 'start' })).toEqual({ kind: 'none' })
    for (const type of ['trivia-sport', 'trivia-world', 'music', 'logo'] as const) {
      expect(land({ index: 2, type })).toEqual({ kind: 'question', tileType: type })
    }
  })
})

describe('wheelEntries', () => {
  it('only offers implemented segments with a weight', () => {
    const positive = wheelEntries('positive', gameConfig).map((entry) => entry.id)
    expect(positive).toContain('move+10')
    expect(positive).not.toContain('steal-player')
    const negative = wheelEntries('negative', gameConfig).map((entry) => entry.id)
    expect(negative).toContain('bankrupt')
    expect(negative).not.toContain('lose-player')
  })

  it('drops segments with weight 0', () => {
    const config = {
      ...gameConfig,
      weights: { ...gameConfig.weights, positiveWheel: { 'move+1': 0, nothing: 1 } },
    }
    expect(wheelEntries('positive', config).map((entry) => entry.id)).toEqual(['nothing'])
  })
})

describe('applyWheelEffect', () => {
  const wallet = { position: 10, money: 500 }

  it('moves and clamps', () => {
    expect(applyWheelEffect({ type: 'move', steps: 3 }, wallet, 49).position).toBe(13)
    expect(applyWheelEffect({ type: 'move', steps: -20 }, wallet, 49).position).toBe(0)
    expect(applyWheelEffect({ type: 'move', steps: 100 }, wallet, 49).position).toBe(49)
  })

  it('changes money but never below 0', () => {
    expect(applyWheelEffect({ type: 'money', amount: 1000 }, wallet, 49).money).toBe(1500)
    expect(applyWheelEffect({ type: 'money', amount: -1000 }, wallet, 49).money).toBe(0)
  })

  it('bankrupt sets money to 0 and nothing changes nothing', () => {
    expect(applyWheelEffect({ type: 'bankrupt' }, wallet, 49)).toEqual({ position: 10, money: 0 })
    expect(applyWheelEffect({ type: 'nothing' }, wallet, 49)).toEqual(wallet)
  })
})

describe('segmentLabel', () => {
  const text = {
    move: '',
    money: '',
    bankrupt: 'Bankroet',
    nothing: 'Niks',
    'steal-player': '',
    'lose-player': '',
  }

  it('formats moves, money and text segments', () => {
    expect(segmentLabel({ type: 'move', steps: 3 }, 'ƒ', text)).toBe('+3')
    expect(segmentLabel({ type: 'move', steps: -2 }, 'ƒ', text)).toBe('−2')
    expect(segmentLabel({ type: 'money', amount: 1000 }, 'ƒ', text)).toBe('+ƒ1000')
    expect(segmentLabel({ type: 'money', amount: -500 }, 'ƒ', text)).toBe('−ƒ500')
    expect(segmentLabel({ type: 'bankrupt' }, 'ƒ', text)).toBe('Bankroet')
  })
})

describe('pickQuestion', () => {
  const pool = ['a', 'b', 'c'].map((id) => ({ id }))

  it('picks an unused question and records it', () => {
    const { question, usedIds } = pickQuestion(pool, ['a', 'b'], () => 0)
    expect(question.id).toBe('c')
    expect(usedIds).toEqual(['a', 'b', 'c'])
  })

  it('restarts only the exhausted pool', () => {
    const { question, usedIds } = pickQuestion(pool, ['x', 'a', 'b', 'c'], () => 0)
    expect(question.id).toBe('a')
    expect(usedIds).toEqual(['x', 'a'])
  })
})

describe('questionPool', () => {
  const all: { id: string; category: TriviaCategory }[] = [
    { id: '1', category: 'sport' },
    { id: '2', category: 'food' },
  ]

  it('filters on the trivia tile category', () => {
    expect(questionPool('trivia-food', all)).toEqual([all[1]])
  })

  it('uses every question for tiles without a category', () => {
    expect(questionPool('music', all)).toEqual(all)
  })
})
