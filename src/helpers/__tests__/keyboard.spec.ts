import { describe, it, expect } from 'vitest'
import { getNextRovingIndex } from '../keyboard'

describe('getNextRovingIndex', () => {
  it('advances and wraps around on ArrowRight and ArrowDown', () => {
    expect(getNextRovingIndex('ArrowRight', 0, 3)).toBe(1)
    expect(getNextRovingIndex('ArrowRight', 2, 3)).toBe(0)
    expect(getNextRovingIndex('ArrowDown', 1, 3)).toBe(2)
  })

  it('moves backward and wraps around on ArrowLeft and ArrowUp', () => {
    expect(getNextRovingIndex('ArrowLeft', 0, 3)).toBe(2)
    expect(getNextRovingIndex('ArrowUp', 1, 3)).toBe(0)
  })

  it('jumps to the start or end on Home and End', () => {
    expect(getNextRovingIndex('Home', 2, 4)).toBe(0)
    expect(getNextRovingIndex('End', 1, 4)).toBe(3)
  })

  it('ignores vertical arrows when orientation is horizontal', () => {
    expect(getNextRovingIndex('ArrowDown', 0, 3, 'horizontal')).toBeNull()
    expect(getNextRovingIndex('ArrowUp', 1, 3, 'horizontal')).toBeNull()
  })

  it('returns null for unrelated keys or empty collections', () => {
    expect(getNextRovingIndex('Tab', 0, 3)).toBeNull()
    expect(getNextRovingIndex('ArrowRight', 0, 0)).toBeNull()
  })
})
