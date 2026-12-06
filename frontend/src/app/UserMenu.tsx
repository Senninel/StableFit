import { ChevronDownIcon, LogOutIcon, UserRoundIcon } from 'lucide-react'
import { Link } from 'react-router'

import { useCurrentUser } from '@/shared/hooks/useCurrentUser'
import { useLogout } from '@/shared/hooks/useLogout'
import { Button } from '@/shared/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'

import { ACCOUNT_ITEMS } from './navigation'

/** Account menu in the app header: who is signed in, Profil and Sala mea, and logout. */
export function UserMenu() {
  const { data: user } = useCurrentUser()
  const { logout, isPending } = useLogout()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            className="max-w-48 min-w-11 px-2 sm:px-3"
            aria-label={user ? `Meniul contului, ${user.username}` : 'Meniul contului'}
          />
        }
      >
        <UserRoundIcon aria-hidden="true" className="size-5" />
        <span className="hidden truncate sm:inline">{user?.username}</span>
        <ChevronDownIcon
          aria-hidden="true"
          className="hidden size-4 text-muted-foreground sm:block"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col gap-0.5">
            <span className="truncate text-base text-foreground">{user?.username}</span>
            <span className="truncate font-normal">{user?.email}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {ACCOUNT_ITEMS.map(({ to, label, icon: Icon }) => (
            <DropdownMenuItem key={to} render={<Link to={to} />}>
              <Icon aria-hidden="true" className="size-5" />
              {label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => void logout()} aria-busy={isPending}>
          <LogOutIcon aria-hidden="true" className="size-5" />
          {isPending ? 'Se deconecteaza...' : 'Iesi din cont'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
