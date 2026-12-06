import { NavLink } from 'react-router'

import { cn } from '@/shared/lib/utils'

import { NAV_ITEMS, TAB_ITEMS } from './navigation'

/** Desktop (md+): every section, in a sticky sidebar under the header. */
export function SideNav() {
  return (
    <nav aria-label="Navigare principala" className="hidden md:block">
      <ul className="sticky top-16 flex w-52 flex-col gap-1 py-6 pr-4">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                cn(
                  'flex h-11 items-center gap-3 rounded-lg px-3 text-base font-medium transition-colors duration-100 outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                  isActive
                    ? 'bg-primary/10 text-primary-tint'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )
              }
            >
              <Icon aria-hidden="true" className="size-5 shrink-0" />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** Phones: fixed bottom tab bar with the four main sections. Profil and Sala mea live in the account menu. */
export function BottomNav() {
  return (
    <nav
      aria-label="Navigare principala"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-[backdrop-filter]:bg-background/85 md:hidden"
    >
      <ul className="grid h-16 grid-cols-4">
        {TAB_ITEMS.map(({ to, label, icon: Icon }) => (
          <li key={to} className="flex">
            <NavLink
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                cn(
                  'relative flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 text-sm font-medium transition-colors duration-100 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset',
                  isActive ? 'text-primary-tint' : 'text-muted-foreground hover:text-foreground',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-0 h-0.5 w-10 rounded-full bg-primary-tint"
                    />
                  ) : null}
                  <Icon aria-hidden="true" className="size-6" strokeWidth={isActive ? 2.25 : 2} />
                  {label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
