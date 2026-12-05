import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { jsonResponse, renderRoute } from '@/test/render'

import RegisterPage from './RegisterPage'

async function fillValid() {
  await userEvent.type(screen.getByLabelText('Nume de utilizator'), 'ana.pop')
  await userEvent.type(screen.getByLabelText('Email'), 'ana@exemplu.ro')
  await userEvent.type(screen.getByLabelText('Parola'), 'parola123')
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
})
