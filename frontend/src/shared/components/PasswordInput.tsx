import { EyeIcon, EyeOffIcon } from 'lucide-react'
import { type ComponentProps, useState } from 'react'

import { cn } from '@/shared/lib/utils'
import { Input } from '@/shared/ui/input'

interface ToggleLabels {
  show: string
  hide: string
}

const PASSWORD_TOGGLE: ToggleLabels = { show: 'Arata parola', hide: 'Ascunde parola' }

type PasswordInputProps = Omit<ComponentProps<typeof Input>, 'type'> & {
  /** Accessible names of the show/hide button. Give each field on a page its own pair. */
  toggleLabels?: ToggleLabels
}

/** Password field with a show/hide toggle. */
export function PasswordInput({
  className,
  toggleLabels = PASSWORD_TOGGLE,
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="relative">
      <Input {...props} type={visible ? 'text' : 'password'} className={cn('pr-12', className)} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? toggleLabels.hide : toggleLabels.show}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-muted-foreground transition-colors duration-100 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {visible ? <EyeOffIcon className="size-5" /> : <EyeIcon className="size-5" />}
      </button>
    </div>
  )
}
