import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { Stepper } from './Stepper'

function Harness({ initial, onChange }: { initial: number; onChange?: (v: number) => void }) {
  const [value, setValue] = useState(initial)
  return (
    <Stepper
      value={value}
      onChange={(v) => {
        setValue(v)
        onChange?.(v)
      }}
      min={1}
      max={3}
      step={1}
      format={(v) => `${v} buc`}
      label="Cantitate"
      decreaseLabel="Mai putin"
      increaseLabel="Mai mult"
    />
  )
}

describe('Stepper', () => {
  it('steps within the range and announces the value', async () => {
    const onChange = vi.fn()
    render(<Harness initial={2} onChange={onChange} />)
    const group = screen.getByRole('group', { name: 'Cantitate' })
    expect(screen.getByRole('status')).toHaveTextContent('2 buc')

    await userEvent.click(screen.getByRole('button', { name: 'Mai mult' }))
    expect(screen.getByRole('status')).toHaveTextContent('3 buc')
    expect(group).toContainElement(screen.getByRole('status'))
    expect(onChange).toHaveBeenLastCalledWith(3)
  })

  it('turns a button off at its end of the range but keeps it focusable', async () => {
    const onChange = vi.fn()
    render(<Harness initial={2} onChange={onChange} />)
    const more = screen.getByRole('button', { name: 'Mai mult' })

    await userEvent.click(more)
    expect(more).toHaveAttribute('aria-disabled', 'true')
    expect(more).toHaveFocus()
    await userEvent.click(more)
    expect(onChange).toHaveBeenCalledTimes(1)

    const less = screen.getByRole('button', { name: 'Mai putin' })
    await userEvent.click(less)
    await userEvent.click(less)
    expect(screen.getByRole('status')).toHaveTextContent('1 buc')
    expect(less).toHaveAttribute('aria-disabled', 'true')
  })
})
