import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { renderRoute } from '@/test/render'

import { Logo } from './Logo'

describe('Logo', () => {
  it('is a link home with an accessible name', async () => {
    const { router } = renderRoute('/register', <Logo />)

    const link = screen.getByRole('link', { name: 'StableFit, pagina principala' })
    expect(link).toHaveAttribute('href', '/')

    await userEvent.click(link)
    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
  })
})
