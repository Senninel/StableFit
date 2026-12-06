import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { jsonResponse, renderRoute } from '@/test/render'

import RegisterPage from './RegisterPage'

async function fillValid() {
  await userEvent.type(screen.getByLabelText('Nume de utilizator'), 'ana.pop')
  await userEvent.type(screen.getByLabelText('Email'), 'ana@exemplu.ro')
  await userEvent.type(screen.getByLabelText('Parola'), 'parola123')
  await userEvent.type(screen.getByLabelText('Confirma parola'), 'parola123')
}

describe('RegisterPage', () => {
  it('shows backend 400 validation errors on the matching fields', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse(400, { status: 400, errors: { Username: ['bad'], Email: ['bad'] } }),
        ),
    )
    renderRoute('/register', <RegisterPage />)
    await fillValid()
    await userEvent.click(screen.getByRole('button', { name: 'Creeaza contul' }))

    expect(await screen.findByText(/intre 3 si 50 de caractere$/)).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
  })

  it('shows "email already taken" (409) on the email field', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse(409, { status: 409, detail: "Email 'ana@exemplu.ro' is already taken." }),
        ),
    )
    renderRoute('/register', <RegisterPage />)
    await fillValid()
    await userEvent.click(screen.getByRole('button', { name: 'Creeaza contul' }))

    expect(await screen.findByText(/Exista deja un cont cu acest email/)).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveFocus()
  })

  it('blocks a username with spaces before calling the API', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    renderRoute('/register', <RegisterPage />)
    await userEvent.type(screen.getByLabelText('Nume de utilizator'), 'ana pop')
    await userEvent.click(screen.getByRole('button', { name: 'Creeaza contul' }))

    expect(await screen.findByText(/fara spatii/)).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('sends only username, email and password (no confirmation) to the API', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(400, { status: 400, errors: {} }))
    vi.stubGlobal('fetch', fetchMock)
    renderRoute('/register', <RegisterPage />)
    await fillValid()
    await userEvent.click(screen.getByRole('button', { name: 'Creeaza contul' }))

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled())
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit
    expect(JSON.parse(init.body as string)).toEqual({
      username: 'ana.pop',
      email: 'ana@exemplu.ro',
      password: 'parola123',
    })
  })

  it('shows the mismatch on blur and blocks submit', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    renderRoute('/register', <RegisterPage />)
    await userEvent.type(screen.getByLabelText('Parola'), 'parola123')
    const confirm = screen.getByLabelText('Confirma parola')
    await userEvent.type(confirm, 'parola12')
    expect(screen.queryByText('Parolele nu coincid')).not.toBeInTheDocument()
    await userEvent.tab()

    expect(await screen.findByText('Parolele nu coincid')).toBeInTheDocument()
    expect(confirm).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Parola')).toHaveAttribute('aria-invalid', 'false')
    await userEvent.click(screen.getByRole('button', { name: 'Creeaza contul' }))
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('re-checks the confirmation when the password changes afterwards', async () => {
    vi.stubGlobal('fetch', vi.fn())
    renderRoute('/register', <RegisterPage />)
    const password = screen.getByLabelText('Parola')
    const confirm = screen.getByLabelText('Confirma parola')
    await userEvent.type(password, 'parola123')
    await userEvent.type(confirm, 'parola123')
    await userEvent.tab()
    expect(confirm).toHaveAttribute('aria-invalid', 'false')

    // Password changes: the (unchanged) confirmation no longer matches.
    await userEvent.type(password, '4')
    expect(await screen.findByText('Parolele nu coincid')).toBeInTheDocument()
    expect(confirm).toHaveAttribute('aria-invalid', 'true')

    // Back to matching: the error clears without touching the confirm field.
    await userEvent.type(password, '{Backspace}')
    await vi.waitFor(() =>
      expect(screen.queryByText('Parolele nu coincid')).not.toBeInTheDocument(),
    )
    expect(confirm).toHaveAttribute('aria-invalid', 'false')
  })

  it('allows pasting into the confirmation', async () => {
    vi.stubGlobal('fetch', vi.fn())
    renderRoute('/register', <RegisterPage />)
    const confirm = screen.getByLabelText('Confirma parola')
    await userEvent.click(confirm)
    await userEvent.paste('parola123')
    expect(confirm).toHaveValue('parola123')
    expect(confirm).toHaveAttribute('autocomplete', 'new-password')
  })

  it('gives each show/hide button its own name', async () => {
    vi.stubGlobal('fetch', vi.fn())
    renderRoute('/register', <RegisterPage />)
    const showPassword = screen.getByRole('button', { name: 'Arata parola' })
    const showConfirm = screen.getByRole('button', { name: 'Arata confirmarea parolei' })

    await userEvent.click(showConfirm)
    expect(screen.getByRole('button', { name: 'Ascunde confirmarea parolei' })).toBe(showConfirm)
    expect(screen.getByLabelText('Confirma parola')).toHaveAttribute('type', 'text')
    // Only the confirmation is revealed; the password toggle is unchanged.
    expect(showPassword).toHaveAccessibleName('Arata parola')
    expect(screen.getByLabelText('Parola')).toHaveAttribute('type', 'password')
  })
})
