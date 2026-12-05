import type { ReactNode } from 'react'

import { ThemeToggle } from '@/shared/components/ThemeToggle'

interface AuthLayoutProps {
  title: string
  description: string
  children: ReactNode
  footer: ReactNode
}

export function AuthLayout({ title, description, children, footer }: AuthLayoutProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-4 pt-[max(env(safe-area-inset-top),0.5rem)] md:px-6">
        <span className="font-heading text-2xl font-bold tracking-wide uppercase">
          Stable<span className="text-primary-tint">Fit</span>
        </span>
        <ThemeToggle />
      </header>
      <main className="flex flex-1 items-start justify-center p-4 md:items-center md:p-6">
        <div className="w-full max-w-md">
          <div className="rounded-xl border border-border bg-card p-5 sm:p-8">
            <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
            <p className="mt-1 mb-6 text-base text-muted-foreground">{description}</p>
            {children}
          </div>
          <p className="mt-4 text-center text-base text-muted-foreground">{footer}</p>
        </div>
      </main>
    </div>
  )
}
