import { Outlet } from 'react-router'

import { Logo } from '@/shared/components/Logo'
import { ThemeToggle } from '@/shared/components/ThemeToggle'

import { UserMenu } from './UserMenu'

/**
 * Shell for the signed-in area. Navigation is added here once there are pages to link to:
 * a bottom tab bar on phones (Acasa, Antrenament, Nutritie, Parteneri) and a sidebar from `md` up.
 */
export function AppLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-2 px-4 md:h-16 md:px-6">
          <Logo />
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <UserMenu />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 p-4 md:p-6">
        <Outlet />
      </main>
    </div>
  )
}
