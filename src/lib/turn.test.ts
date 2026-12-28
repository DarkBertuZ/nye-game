import { describe, expect, it } from 'vitest'
import { gameConfig } from '../config/game.config'
import type { Tile, WheelSegmentDef } from '../config/types'
import type { TriviaCategory } from '../data/questions'
import { translate } from '../i18n'
import {
  applyWheelEffect,
  crossedRibbons,
  megaWheelEntries,
  movePosition,
  pickQuestion,
  questionPool,
  resolveLanding,
  rollDie,
  segmentLabelKey,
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

describe('crossedRibbons', () => {
  const ribbon = { after: 34, broken: false }
  const next = { after: 36, broken: false }

  it('finds every ribbon a move passes, in both directions', () => {
    expect(crossedRibbons(33, 36, [ribbon, next])).toEqual([ribbon])
    expect(crossedRibbons(35, 34, [ribbon, next])).toEqual([ribbon])
    expect(crossedRibbons(30, 41, [ribbon, next])).toEqual([ribbon, next])
  })

  it('ignores moves next to the ribbon and broken ribbons', () => {
    expect(crossedRibbons(32, 34, [ribbon])).toEqual([])
    expect(crossedRibbons(35, 36, [ribbon])).toEqual([])
    expect(crossedRibbons(34, 35, [{ ...ribbon, broken: true }])).toEqual([])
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
    for (const type of [
      'trivia-sport',
      'trivia-world',
      'trivia-geography',
      'music',
      'logo',
    ] as const) {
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

  it('builds the mega wheel from its own weights', () => {
    const mega = wheelEntries('mega', gameConfig)
    expect(Object.fromEntries(mega.map(({ id, weight }) => [id, weight]))).toEqual(
      gameConfig.weights.megaWheel,
    )
  })

  it('doubles only moves and money on the upgraded mega wheel, without a second upgrade', () => {
    const upgraded = megaWheelEntries(gameConfig, true)
    const defs = Object.fromEntries(upgraded.map(({ id, def }) => [id, def]))
    expect(defs).toEqual({
      'move+5': { type: 'move', steps: 10 },
      'move+10': { type: 'move', steps: 20 },
      tornado: { type: 'tornado' },
      jackpot: { type: 'jackpot' },
      'money+3000': { type: 'money', amount: 6000 },
      'money+5000': { type: 'money', amount: 10000 },
      verdubbelinda: { type: 'verdubbelinda' },
      beena: { type: 'beena' },
      knockback: { type: 'knockback' },
      shield: { type: 'shield' },
    })
  })

  it('drops segments with weight 0', () => {
    const config = {
      ...gameConfig,
      weights: { ...gameConfig.weights, positiveWheel: { 'move+1': 0, nothing: 1 } },
    }
    expect(wheelEntries('positive', config).map((entry) => entry.id)).toEqual(['nothing'])
  })

  it('only shows transfer segments to eligible teams', () => {
    const teams = [
      { id: 'red', players: ['Ada', 'Bo'] },
      { id: 'blue', players: ['Cam', 'Dee'] },
      { id: 'green', players: ['Eve', 'Finn', 'Gus'] },
    ]
    const show = (kind: 'positive' | 'negative', teamIndex: number) =>
      wheelEntries(kind, gameConfig, { teams, teamIndex }).map((entry) => entry.id)
    expect(show('positive', 0)).toContain('steal-player')
    expect(show('negative', 0)).not.toContain('lose-player')
    expect(show('positive', 2)).not.toContain('steal-player')
    expect(show('negative', 2)).toContain('lose-player')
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

describe('segmentLabelKey', () => {
  it.each<[WheelSegmentDef, string]>([
    [{ type: 'move', steps: 3 }, '+3'],
    [{ type: 'move', steps: -2 }, '−2'],
    [{ type: 'money', amount: 1000 }, '+ƒ1000'],
    [{ type: 'money', amount: -500 }, '−ƒ500'],
    [{ type: 'bankrupt' }, 'Bankcorrupt'],
    [{ type: 'nothing' }, 'Niks'],
    [{ type: 'steal-player' }, 'Steel speler'],
    [{ type: 'lose-player' }, 'Verlies speler'],
    [{ type: 'jackpot' }, 'Jackpot ƒ3000'],
  ])('translates %j', (def, dutch) => {
    const { key, params } = segmentLabelKey(def, 'ƒ', 3000)
    expect(translate(key, params)).toBe(dutch)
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
