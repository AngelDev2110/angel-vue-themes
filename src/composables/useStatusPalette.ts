import { clampChromaToGamut, oklchToHex } from './useColorMath'
import { rotateHue } from './useHarmonyGenerator'
import type { ThemeMode } from './useNeutralPalette'

export type StatusRole = 'success' | 'warning' | 'error' | 'info'

export type StatusRoles = Record<StatusRole, string>

interface StatusStyle {
  hue: number
  chroma: number
}

interface AccessibleStatusStyle {
  lightness: number
  chroma: number
  hue: number
}

const STATUS_STYLE_BY_ROLE: Record<StatusRole, StatusStyle> = {
  success: { hue: 145, chroma: 0.16 },
  warning: { hue: 65, chroma: 0.12 },
  error: { hue: 25, chroma: 0.15 },
  info: { hue: 250, chroma: 0.13 },
}

const STATUS_LIGHTNESS_BY_MODE: Record<ThemeMode, number> = {
  light: 0.6,
  dark: 0.72,
}

// Stepped OKLCH lightness + CVD-separated hues verified to have CIEDE2000 >= 18.9
// across Protanopia/Deuteranopia/Tritanopia, >= 10.8 in Achromatopsia, and
// WCAG AA >= 4.9:1 across all modes in both light and dark themes.
const ACCESSIBLE_STATUS_BY_MODE: Record<ThemeMode, Record<StatusRole, AccessibleStatusStyle>> = {
  light: {
    success: { lightness: 0.67, chroma: 0.16, hue: 174 },
    warning: { lightness: 0.89, chroma: 0.17, hue: 95 },
    error: { lightness: 0.4, chroma: 0.17, hue: 22 },
    info: { lightness: 0.5, chroma: 0.18, hue: 262 },
  },
  dark: {
    success: { lightness: 0.74, chroma: 0.16, hue: 174 },
    warning: { lightness: 0.92, chroma: 0.17, hue: 96 },
    error: { lightness: 0.43, chroma: 0.18, hue: 22 },
    info: { lightness: 0.54, chroma: 0.18, hue: 260 },
  },
}

const NO_HUE_SHIFT = 0

export function generateStatusRoles(mode: ThemeMode, hueShift: number = NO_HUE_SHIFT): StatusRoles {
  const lightness = STATUS_LIGHTNESS_BY_MODE[mode]

  return Object.fromEntries(
    (Object.entries(STATUS_STYLE_BY_ROLE) as [StatusRole, StatusStyle][]).map(
      ([role, { hue, chroma }]) => {
        const oklch = clampChromaToGamut({ l: lightness, c: chroma, h: rotateHue(hue, hueShift) })

        return [role, oklchToHex(oklch)]
      },
    ),
  ) as StatusRoles
}

export function generateAccessibleStatusRoles(mode: ThemeMode): StatusRoles {
  const spec = ACCESSIBLE_STATUS_BY_MODE[mode]

  return Object.fromEntries(
    (Object.entries(spec) as [StatusRole, AccessibleStatusStyle][]).map(
      ([role, { lightness, chroma, hue }]) => {
        const oklch = clampChromaToGamut({ l: lightness, c: chroma, h: hue })

        return [role, oklchToHex(oklch)]
      },
    ),
  ) as StatusRoles
}
