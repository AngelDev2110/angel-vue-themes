const NEXT_INDEX_OFFSET = 1
const PREVIOUS_INDEX_OFFSET = -1
const FIRST_INDEX = 0

export type RovingOrientation = 'horizontal' | 'both'

export function getNextRovingIndex(
  key: string,
  currentIndex: number,
  itemCount: number,
  orientation: RovingOrientation = 'both',
): number | null {
  if (itemCount <= 0) return null

  const isNext = key === 'ArrowRight' || (orientation === 'both' && key === 'ArrowDown')
  const isPrevious = key === 'ArrowLeft' || (orientation === 'both' && key === 'ArrowUp')

  if (isNext) {
    return (currentIndex + NEXT_INDEX_OFFSET + itemCount) % itemCount
  }

  if (isPrevious) {
    return (currentIndex + PREVIOUS_INDEX_OFFSET + itemCount) % itemCount
  }

  if (key === 'Home') return FIRST_INDEX
  if (key === 'End') return itemCount - 1

  return null
}
