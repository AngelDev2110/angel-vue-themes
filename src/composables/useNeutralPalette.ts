import { clampChromaToGamut, oklchToHex } from './useColorMath'
import type { Oklch } from './useColorMath'

export type ThemeMode = 'light' | 'dark'

export interface NeutralRoles {
  background: string
  surface: string
  text: string
}

interface NeutralTone {
  lightness: number
  chroma: number
}

interface NeutralRoleSpec {
  background: NeutralTone
  surface: NeutralTone
  text: NeutralTone
}

const LIGHT_MODE_NEUTRAL_SPEC: NeutralRoleSpec = {
  background: { lightness: 0.962, chroma: 0.008 },
  surface: { lightness: 0.988, chroma: 0.006 },
  text: { lightness: 0.19, chroma: 0.012 },
}

const DARK_MODE_NEUTRAL_SPEC: NeutralRoleSpec = {
  background: { lightness: 0.155, chroma: 0.01 },
  surface: { lightness: 0.205, chroma: 0.012 },
  text: { lightness: 0.945, chroma: 0.008 },
}

const NEUTRAL_SPEC_BY_MODE: Record<ThemeMode, NeutralRoleSpec> = {
  light: LIGHT_MODE_NEUTRAL_SPEC,
  dark: DARK_MODE_NEUTRAL_SPEC,
}

export function generateNeutralRoles(base: Oklch, mode: ThemeMode): NeutralRoles {
  const { background, surface, text } = NEUTRAL_SPEC_BY_MODE[mode]
  const toNeutralHex = ({ lightness, chroma }: NeutralTone) =>
    oklchToHex(clampChromaToGamut({ l: lightness, c: chroma, h: base.h }))

  return {
    background: toNeutralHex(background),
    surface: toNeutralHex(surface),
    text: toNeutralHex(text),
  }
}
