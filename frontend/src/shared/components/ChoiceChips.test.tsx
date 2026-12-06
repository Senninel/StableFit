import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DumbbellIcon } from 'lucide-react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'

import { ChoiceChips, type ChipOption } from './ChoiceChips'

function Harness({
  options,
  variant,
  multiple = false,
}: {
  options: ChipOption<number>[]
  variant: 'chips' | 'cards' | 'days'
  multiple?: boolean
}) {
  const [value, setValue] = useState<number[]>([])
  return (
    <>
      <span id="label">Alege</span>
      <ChoiceChips
        options={options}
        value={value}
        onChange={setValue}
        variant={variant}
        multiple={multiple}
        aria-labelledby="label"
      />
    </>
  )
}

const checkIn = (el: HTMLElement) => el.querySelector('svg.lucide-check')

describe('ChoiceChips', () => {
  it.each([
    ['chips with an icon', 'chips' as const, [{ value: 1, label: 'Forta', icon: DumbbellIcon }]],
    ['chips without an icon', 'chips' as const, [{ value: 1, label: 'Barbat' }]],
    ['cards', 'cards' as const, [{ value: 1, label: 'Forta', icon: DumbbellIcon }]],
    ['days', 'days' as const, [{ value: 1, label: 'Luni', short: 'L' }]],
  ])('%s: a selected chip carries a check icon, not only colour', async (_, variant, options) => {
    render(<Harness options={options} variant={variant} multiple={variant === 'days'} />)
    const chip = screen.getByRole('button', { name: options[0]?.label })
    expect(checkIn(chip)).not.toBeNull()
    expect(chip).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(chip)
    expect(chip).toHaveAttribute('aria-pressed', 'true')
    expect(chip).toHaveAttribute('data-pressed')
  })

  it('single choice keeps one chip selected (a second click does not clear it)', async () => {
    render(
      <Harness
        variant="chips"
        options={[
          { value: 0, label: 'Barbat' },
          { value: 1, label: 'Femeie' },
        ]}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Femeie' }))
    await userEvent.click(screen.getByRole('button', { name: 'Femeie' }))
    expect(screen.getByRole('button', { name: 'Femeie' })).toHaveAttribute('aria-pressed', 'true')
  })
})
