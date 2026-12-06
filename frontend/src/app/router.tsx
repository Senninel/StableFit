import { createBrowserRouter, Navigate } from 'react-router'

import { AppLayout } from './AppLayout'
import { ComingSoonPage } from './ComingSoonPage'
import { GuestOnly, RequireAuth, RequireProfile } from './guards'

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
        // Signed in but no profile yet. The page itself sends users who have one home.
        path: '/onboarding',
        lazy: async () => ({
          Component: (await import('@/features/profile/pages/OnboardingPage')).default,
        }),
      },
      {
        element: <RequireProfile />,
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
              {
                path: '/profile',
                lazy: async () => ({
                  Component: (await import('@/features/profile/pages/ProfilePage')).default,
                }),
              },
              {
                path: '/sala-mea',
                lazy: async () => ({
                  Component: (await import('@/features/gyms/pages/GymsPage')).default,
                }),
              },
              // Old address of the page (Blazor and earlier links).
              { path: '/gyms', element: <Navigate to="/sala-mea" replace /> },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', lazy: async () => ({ Component: (await import('./NotFoundPage')).default }) },
])
