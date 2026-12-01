'use client'

// A money (RWF) field that groups thousands with commas while the user types: 1000 stays "1000",
// 10000 shows "10,000", 1000000 shows "1,000,000". Whole numbers only; anything else is dropped.
//
// - Submits under its `name` like any input. The value carries the commas, which the server
//   actions strip with parseAmountInput (src/lib/currency.ts).
// - Works uncontrolled (`defaultValue`) or controlled (`value` + `onChange`). In `onChange`,
//   e.target.value is already formatted, so existing `setX(e.target.value)` handlers keep working.
// - Keeps the cursor next to the same digit when commas appear or disappear, and Backspace/Delete
//   next to a comma removes the digit beside it instead of doing nothing.
// - `component` renders a styled input (e.g. the shadcn `Input`) instead of a plain <input>, so each
//   field keeps its existing look.

import { useLayoutEffect, useRef, useState } from 'react'
import type { ChangeEvent, ComponentProps, ElementType, Ref } from 'react'
import { formatAmountInput } from '@/lib/currency'

type MoneyInputProps = Omit<ComponentProps<'input'>, 'type' | 'inputMode' | 'value' | 'defaultValue'> & {
  value?: string | number | null
  defaultValue?: string | number | null
  component?: ElementType
}

const countDigits = (s: string) => s.replace(/\D/g, '').length

/** Index just after the `count`-th digit of `text` (0 when count is 0). */
function caretAfterDigits(text: string, count: number): number {
  if (count <= 0) return 0
  let seen = 0
  for (let i = 0; i < text.length; i++) {
    if (text[i] >= '0' && text[i] <= '9' && ++seen === count) return i + 1
  }
  return text.length
}

export function MoneyInput({ value, defaultValue, onChange, component: Component = 'input', ref, ...rest }: MoneyInputProps) {
  const controlled = value !== undefined
  const [own, setOwn] = useState(() => formatAmountInput(defaultValue))
  const shown = controlled ? formatAmountInput(value) : own
  const inputRef = useRef<HTMLInputElement | null>(null)
  const caret = useRef<number | null>(null)

  // Put the cursor back after React has written the re-formatted value.
  useLayoutEffect(() => {
    const el = inputRef.current
    if (el && caret.current !== null && document.activeElement === el) el.setSelectionRange(caret.current, caret.current)
    caret.current = null
  })

  function setRefs(el: HTMLInputElement | null) {
    inputRef.current = el
    if (typeof ref === 'function') ref(el)
    else if (ref) (ref as { current: HTMLInputElement | null }).current = el
  }

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const el = e.target
    let raw = el.value
    let pos = el.selectionStart ?? raw.length
    // Deleting only a comma changes no digit, and formatting would put the comma straight back:
    // delete the digit beside it instead.
    if (raw.length < shown.length && raw.replace(/\D/g, '') === shown.replace(/\D/g, '')) {
      const kind = (e.nativeEvent as InputEvent).inputType
      if (kind === 'deleteContentForward') raw = raw.slice(0, pos) + raw.slice(pos + 1)
      else if (pos > 0) { raw = raw.slice(0, pos - 1) + raw.slice(pos); pos -= 1 }
    }
    const next = formatAmountInput(raw)
    caret.current = caretAfterDigits(next, Math.min(countDigits(raw.slice(0, pos)), countDigits(next)))
    el.value = next
    if (!controlled) setOwn(next)
    onChange?.(e)
  }

  return (
    <Component
      {...rest}
      ref={setRefs as Ref<HTMLInputElement>}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={shown}
      onChange={handleChange}
    />
  )
}
