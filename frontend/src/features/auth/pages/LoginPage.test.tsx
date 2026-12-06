import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { jsonResponse, renderRoute } from '@/test/render'

import LoginPage from './LoginPage'

describe('LoginPage', () => {
  it('shows field errors and focuses the first invalid field when submitted empty', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    renderRoute('/login', <LoginPage />)

    await userEvent.click(screen.getByRole('button', { name: 'Intra in cont' }))

    expect(await screen.findByText('Introdu adresa de email')).toBeInTheDocument()
    expect(screen.getByText('Introdu parola')).toBeInTheDocument()
    const email = screen.getByLabelText('Email')
    expect(email).toHaveFocus()
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(email).toHaveAccessibleDescription('Introdu adresa de email')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('validates on blur, not while typing the first time', async () => {
    vi.stubGlobal('fetch', vi.fn())
    renderRoute('/login', <LoginPage />)
    const email = screen.getByLabelText('Email')

    await userEvent.type(email, 'ana')
    expect(screen.queryByText(/email valid/)).not.toBeInTheDocument()

    await userEvent.tab()
    expect(await screen.findByText(/email valid/)).toBeInTheDocument()

    await userEvent.type(email, '@exemplu.ro')
    await waitFor(() => expect(screen.queryByText(/email valid/)).not.toBeInTheDocument())
  })

  it('shows a form-level message on wrong credentials (401) without leaving the page', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse(401, { status: 401, detail: 'Invalid email or password.' }),
        ),
    )
    const { router } = renderRoute('/login', <LoginPage />)

    await userEvent.type(screen.getByLabelText('Email'), 'ana@exemplu.ro')
    await userEvent.type(screen.getByLabelText('Parola'), 'gresit123')
    await userEvent.click(screen.getByRole('button', { name: 'Intra in cont' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Email sau parola incorecta')
    expect(router.state.location.pathname).toBe('/login')
  })

  it('navigates home after a successful login', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        jsonResponse(200, { userId: '1', email: 'ana@exemplu.ro', username: 'ana' }),
      )
    vi.stubGlobal('fetch', fetchMock)
    const { router } = renderRoute('/login', <LoginPage />)

    await userEvent.type(screen.getByLabelText('Email'), 'ana@exemplu.ro')
    await userEvent.type(screen.getByLabelText('Parola'), 'parola123')
    await userEvent.click(screen.getByRole('button', { name: 'Intra in cont' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(JSON.parse(init.body as string)).toEqual({
      email: 'ana@exemplu.ro',
      password: 'parola123',
    })
  })
})
