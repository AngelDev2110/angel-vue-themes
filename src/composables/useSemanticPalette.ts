import type { HarmonyType } from './useHarmonyGenerator'

const HUE_BASED_ROLE_ORDER = ['primary', 'secondary', 'tertiary'] as const

const TONAL_SCALE_ROLE_PREFIX = 'primary'

const TONAL_SCALE_HARMONIES: readonly HarmonyType[] = ['monochromatic']

const ROLE_SEPARATOR_PATTERN = /-/g

function mapHueBasedPalette(palette: string[]): Record<string, string> {
  return Object.fromEntries(palette.map((color, index) => [HUE_BASED_ROLE_ORDER[index], color]))
}

function mapTonalScalePalette(palette: string[]): Record<string, string> {
  const [baseTone] = palette
  const scale = Object.fromEntries(
    palette.map((color, index) => [`${TONAL_SCALE_ROLE_PREFIX}-${index + 1}`, color]),
  )

  return baseTone ? { [TONAL_SCALE_ROLE_PREFIX]: baseTone, ...scale } : scale
}

export function getPaletteRoleNames(harmonyType: HarmonyType, count: number): string[] {
  if (TONAL_SCALE_HARMONIES.includes(harmonyType)) {
    return Array.from({ length: count }, (_, index) => `${TONAL_SCALE_ROLE_PREFIX}-${index + 1}`)
  }

  return Array.from(
    { length: count },
    (_, index) => HUE_BASED_ROLE_ORDER[index] ?? `color-${index + 1}`,
  )
}

export function formatRoleLabel(role: string): string {
  return role.charAt(0).toUpperCase() + role.slice(1).replace(ROLE_SEPARATOR_PATTERN, ' ')
}

export function mapPaletteToRoles(
  harmonyType: HarmonyType,
  palette: string[],
): Record<string, string> {
  return TONAL_SCALE_HARMONIES.includes(harmonyType)
    ? mapTonalScalePalette(palette)
    : mapHueBasedPalette(palette)
}
