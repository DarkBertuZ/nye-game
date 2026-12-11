import { describe, expect, it } from 'vitest'
import { translate } from './index'

describe('i18n', () => {
  it('interpolates params', () => {
    expect(translate('app.wins', { name: 'Rood' })).toBe('Team Rood wint!')
  })
})
