import { describe, expect, it } from 'vitest'
import { formatAmountInput, parseAmountInput } from './currency'

describe('formatAmountInput (money fields while typing)', () => {
  it.each([
    ['100', '100'],
    ['1000', '1000'],
    ['10000', '10,000'],
    ['100000', '100,000'],
    ['1000000', '1,000,000'],
    ['1234567', '1,234,567'],
    ['12a3', '123'],
    ['', ''],
  ])('%j -> %j', (input, expected) => {
    expect(formatAmountInput(input)).toBe(expected)
  })

  it('re-formats text that already has commas, e.g. after a digit is deleted', () => {
    expect(formatAmountInput('10,00')).toBe('1000')
    expect(formatAmountInput('1,0000')).toBe('10,000')
  })

  it('takes numbers from the database and drops anything after a decimal point', () => {
    expect(formatAmountInput(1200)).toBe('1200')
    expect(formatAmountInput(350000)).toBe('350,000')
    expect(formatAmountInput('1,200.50')).toBe('1200')
    expect(formatAmountInput(null)).toBe('')
    expect(formatAmountInput(undefined)).toBe('')
  })

  it('drops leading zeros but keeps a single 0', () => {
    expect(formatAmountInput('007')).toBe('7')
    expect(formatAmountInput('0')).toBe('0')
  })

  it('round-trips through parseAmountInput, which the server actions use', () => {
    for (const n of [0, 100, 1000, 10000, 100000, 1000000, 1234567]) {
      expect(parseAmountInput(formatAmountInput(String(n)))).toBe(n)
    }
  })
})
