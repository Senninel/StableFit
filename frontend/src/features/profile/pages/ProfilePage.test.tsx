import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { UserProfileDto } from '@/api/generated/model'
import { jsonResponse, renderRoute } from '@/test/render'

import ProfilePage from './ProfilePage'

const saved: UserProfileDto = {
  id: 'p1',
  userId: 'u1',
  username: 'ana.pop',
  name: 'Ana Pop',
  email: 'ana@exemplu.ro',
  bio: null,
  goal: 1,
  scheduleDays: [5, 1],
  ageYears: 28,
  weightKg: 61.5,
  heightCm: 168,
  biologicalSex: 1,
  dailyCalorieTarget: null,
  preferredGymName: null,
  preferredGymAddress: null,
  preferredGymLatitude: null,
  preferredGymLongitude: null,
}

type Handler = (url: string, init?: RequestInit) => Response | undefined

function mockApi(handler: Handler) {
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    const res = handler(url, init)
    return res ? Promise.resolve(res) : Promise.reject(new Error(`unexpected ${url}`))
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => vi.unstubAllGlobals())

describe('ProfilePage', () => {
  it('shows the saved profile with ro-RO numbers and Monday-first days', async () => {
    mockApi((url) => (url.endsWith('/api/user-profiles/me') ? jsonResponse(200, saved) : undefined))
    renderRoute('/profile', <ProfilePage />)

    expect(await screen.findByLabelText('Greutate (kg)')).toHaveValue('61,5')
    expect(screen.getByLabelText('Varsta (ani)')).toHaveValue('28')
    expect(screen.getByRole('button', { name: /Masa musculara/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Luni' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Marti' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('link', { name: /Alege o sala/ })).toHaveAttribute('href', '/sala-mea')
  })

  it('blocks emptying a saved value and shows a summary, focusing the first error', async () => {
    const fetchMock = mockApi((url) =>
      url.endsWith('/api/user-profiles/me') ? jsonResponse(200, saved) : undefined,
    )
    renderRoute('/profile', <ProfilePage />)
    const age = await screen.findByLabelText('Varsta (ani)')
    await userEvent.clear(age)
    await userEvent.clear(screen.getByLabelText('Greutate (kg)'))
    await userEvent.type(screen.getByLabelText('Greutate (kg)'), '15')
    await userEvent.click(screen.getByRole('button', { name: 'Salveaza profilul' }))

    expect(await screen.findByText('Corecteaza campurile de mai jos:')).toBeInTheDocument()
    expect(age).toHaveFocus()
    expect(age).toHaveAttribute('aria-invalid', 'true')
    expect(fetchMock).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ method: 'PUT' }),
    )
  })

  it('sends the PUT with parsed numbers and sorted days, then toasts', async () => {
    let body: unknown
    mockApi((url, init) => {
      if (url.endsWith('/api/user-profiles/me') && init?.method === 'PUT') {
        body = JSON.parse(init.body as string)
        return new Response(null, { status: 204 })
      }
      if (url.endsWith('/api/user-profiles/me')) return jsonResponse(200, saved)
      return undefined
    })
    renderRoute('/profile', <ProfilePage />)
    const weight = await screen.findByLabelText('Greutate (kg)')
    await userEvent.clear(weight)
    await userEvent.type(weight, '60,2')
    await userEvent.click(screen.getByRole('button', { name: 'Duminica' }))
    await userEvent.click(screen.getByRole('button', { name: 'Miercuri' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salveaza profilul' }))

    await waitFor(() => expect(body).toBeDefined())
    expect(body).toEqual({
      goal: 1,
      biologicalSex: 1,
      ageYears: 28,
      heightCm: 168,
      weightKg: 60.2,
      dailyCalorieTarget: null,
      scheduleDays: [1, 3, 5, 0],
      bio: '',
    })
  })

  it('maps a server 400 (PascalCase keys) onto the field in Romanian', async () => {
    mockApi((url, init) => {
      if (url.endsWith('/api/user-profiles/me') && init?.method === 'PUT') {
        return jsonResponse(400, {
          title: 'Validation Error',
          status: 400,
          errors: { HeightCm: ["'Height Cm' must be between 50 and 300."] },
        })
      }
      if (url.endsWith('/api/user-profiles/me')) return jsonResponse(200, saved)
      return undefined
    })
    renderRoute('/profile', <ProfilePage />)
    await screen.findByLabelText('Inaltime (cm)')
    await userEvent.click(screen.getByRole('button', { name: 'Salveaza profilul' }))

    expect(await screen.findByText('Introdu o inaltime intre 50 si 300 cm.')).toBeInTheDocument()
    expect(screen.getByLabelText('Inaltime (cm)')).toHaveFocus()
  })

  it('shows an error state with retry when the profile cannot load', async () => {
    mockApi((url) =>
      url.endsWith('/api/user-profiles/me') ? jsonResponse(500, { title: 'boom' }) : undefined,
    )
    renderRoute('/profile', <ProfilePage />)
    expect(await screen.findByText(/Nu am putut incarca profilul/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reincearca' })).toBeInTheDocument()
  })
})
