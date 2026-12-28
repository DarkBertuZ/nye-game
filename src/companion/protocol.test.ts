import { describe, expect, it } from 'vitest'
import { MAX_MONEY_CHANGE, parseCommand } from './protocol'

describe('parseCommand', () => {
  it('accepts every command type', () => {
    expect(parseCommand({ type: 'rerollQuestion' })).toEqual({ type: 'rerollQuestion' })
    expect(parseCommand({ type: 'fakeBankrupt' })).toEqual({ type: 'fakeBankrupt' })
    expect(parseCommand({ type: 'extendBoard' })).toEqual({ type: 'extendBoard' })
    expect(parseCommand({ type: 'verdubbelinda' })).toEqual({ type: 'verdubbelinda' })
    expect(parseCommand({ type: 'shield' })).toEqual({ type: 'shield' })
    expect(parseCommand({ type: 'knockback' })).toEqual({ type: 'knockback' })
    expect(parseCommand({ type: 'addMoney', teamId: 'team-1', amount: -500 })).toEqual({
      type: 'addMoney',
      teamId: 'team-1',
      amount: -500,
    })
    expect(parseCommand({ type: 'armSnakeTrap', armed: true })).toEqual({
      type: 'armSnakeTrap',
      armed: true,
    })
    for (const command of [
      { type: 'skipSong', direction: 'next' },
      { type: 'skipSong', direction: 'previous' },
      { type: 'changeMusicVolume', direction: 'up' },
      { type: 'changeMusicVolume', direction: 'down' },
      { type: 'muteMusic', muted: true },
      { type: 'resetGame' },
    ]) {
      expect(parseCommand(command)).toEqual(command)
    }
  })

  it('drops extra fields', () => {
    expect(parseCommand({ type: 'extendBoard', evil: true })).toEqual({ type: 'extendBoard' })
  })

  it('rejects anything else', () => {
    for (const input of [
      null,
      'extendBoard',
      [],
      { type: 'unknown' },
      { type: 'addMoney', teamId: 'team-1', amount: 1.5 },
      { type: 'addMoney', teamId: 'team-1', amount: 0 },
      { type: 'addMoney', teamId: 'team-1', amount: '500' },
      { type: 'addMoney', teamId: 'team-1', amount: MAX_MONEY_CHANGE + 1 },
      { type: 'addMoney', teamId: '', amount: 100 },
      { type: 'addMoney', amount: 100 },
      { type: 'armSnakeTrap', armed: 'yes' },
      { type: 'skipSong', direction: 'up' },
      { type: 'changeMusicVolume', direction: 'next' },
      { type: 'muteMusic' },
    ]) {
      expect(parseCommand(input)).toBeUndefined()
    }
  })
})
