import { createBrowserRouter } from 'react-router'

import { AppLayout } from './AppLayout'
import { ComingSoonPage } from './ComingSoonPage'
import { GuestOnly, RequireAuth } from './guards'

export const router = createBrowserRouter([
  {
    element: <GuestOnly />,
    children: [
      {
        path: '/login',
        lazy: async () => ({
          Component: (await import('@/features/auth/pages/LoginPage')).default,
        }),
      },
      {
        path: '/register',
        lazy: async () => ({
          Component: (await import('@/features/auth/pages/RegisterPage')).default,
        }),
      },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          {
            path: '/',
            lazy: async () => ({
              Component: (await import('@/features/home/pages/HomePage')).default,
            }),
          },
          // Sections not migrated from Blazor yet.
          { path: '/workouts', element: <ComingSoonPage title="Antrenament" /> },
          { path: '/nutrition', element: <ComingSoonPage title="Nutritie" /> },
          { path: '/partners', element: <ComingSoonPage title="Parteneri" /> },
          { path: '/profile', element: <ComingSoonPage title="Profil" /> },
          { path: '/gyms', element: <ComingSoonPage title="Sala mea" /> },
        ],
      },
    ],
  },
  { path: '*', lazy: async () => ({ Component: (await import('./NotFoundPage')).default }) },
])
