import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { allLogos } from '../data/logos'
import { LogoImage } from './LogoImage'

it('renders white logos visibly on the light card', () => {
  const logo = allLogos.find((item) => item.slug === 'unity')
  if (!logo) throw new Error('Unity logo is missing')
  const { container } = render(<LogoImage logo={logo} />)

  expect(container.querySelector('path')).toHaveAttribute('fill', '#000000')
})
