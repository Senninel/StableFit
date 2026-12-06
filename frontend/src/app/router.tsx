import { createBrowserRouter } from 'react-router'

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
              { path: '/partners', element: <ComingSoonPage title="Parteneri" /> },
              {
                path: '/profile',
                lazy: async () => ({
                  Component: (await import('@/features/profile/pages/ProfilePage')).default,
                }),
              },
              {
                path: '/nutrition',
                lazy: async () => ({
                  Component: (await import('@/features/nutrition/pages/NutritionPage')).default,
                }),
              },
              {
                path: '/gyms',
                lazy: async () => ({
                  Component: (await import('@/features/gyms/pages/GymsPage')).default,
                }),
              },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', lazy: async () => ({ Component: (await import('./NotFoundPage')).default }) },
])
