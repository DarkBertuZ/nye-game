import { describe, expect, it } from 'vitest'
import { en } from './en'
import { translate } from './index'
import { nl } from './nl'

describe('i18n', () => {
  it('has the same keys in nl and en', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(nl).sort())
  })

  it('interpolates params', () => {
    expect(translate('nl', 'app.turn', { name: 'Rood' })).toBe('Team Rood is aan de beurt')
    expect(translate('en', 'app.wins', { name: 'Red' })).toBe('Team Red wins!')
  })

  it('falls back to Dutch for missing dialect keys', () => {
    expect(translate('li', 'app.newGame')).toBe(nl['app.newGame'])
  })
})
