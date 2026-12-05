import { Outlet } from 'react-router'

import { Logo } from '@/shared/components/Logo'
import { ThemeToggle } from '@/shared/components/ThemeToggle'

import { BottomNav, SideNav } from './AppNav'
import { UserMenu } from './UserMenu'

/**
 * Shell for the signed-in area: header (logo, theme, account menu), a sidebar from `md` up and
 * a bottom tab bar on phones. The main area is padded at the bottom so content never hides
 * behind the tab bar (64px + the safe-area inset).
 */
export function AppLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-2 px-4 md:h-16 md:px-6">
          <Logo />
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <UserMenu />
          </div>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-6xl flex-1 md:px-6">
        <SideNav />
        <main className="min-w-0 flex-1 p-4 pb-[calc(5rem+env(safe-area-inset-bottom))] md:px-0 md:py-6">
          <Outlet />
        </main>
      </div>
      <BottomNav />
    </div>
  )
}
