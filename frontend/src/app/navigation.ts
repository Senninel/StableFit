import {
  AppleIcon,
  DumbbellIcon,
  HouseIcon,
  type LucideIcon,
  MapPinIcon,
  UserRoundIcon,
  UsersRoundIcon,
} from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  /** Shown in the phone tab bar (max 4); the rest only in the desktop sidebar and account menu. */
  tab: boolean
}

export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: 'Acasa', icon: HouseIcon, tab: true },
  { to: '/workouts', label: 'Antrenament', icon: DumbbellIcon, tab: true },
  { to: '/nutrition', label: 'Nutritie', icon: AppleIcon, tab: true },
  { to: '/partners', label: 'Parteneri', icon: UsersRoundIcon, tab: true },
  { to: '/profile', label: 'Profil', icon: UserRoundIcon, tab: false },
  { to: '/sala-mea', label: 'Sala mea', icon: MapPinIcon, tab: false },
]

export const TAB_ITEMS = NAV_ITEMS.filter((item) => item.tab)
export const ACCOUNT_ITEMS = NAV_ITEMS.filter((item) => !item.tab)
