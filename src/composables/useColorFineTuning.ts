import { clamp } from '../helpers/math'
import { clampChromaToGamut, oklchToHex, type Oklch } from './useColorMath'
import { rotateHue } from './useHarmonyGenerator'

export interface OklchAdjustment {
  l: number
  c: number
  h: number
}

export const NO_ADJUSTMENT: OklchAdjustment = { l: 0, c: 0, h: 0 }

const MIN_LIGHTNESS = 0
const MAX_LIGHTNESS = 1
const MIN_CHROMA = 0
const MAX_CHROMA_PREVIEW = 0.4
const FULL_HUE_CIRCLE = 360

const LIGHTNESS_GRADIENT_STOPS = 7
const CHROMA_GRADIENT_STOPS = 6
const HUE_GRADIENT_STOPS = 12

export function applyAdjustment(base: Oklch, adjustment: OklchAdjustment): Oklch {
  return clampChromaToGamut({
    l: clamp(base.l + adjustment.l, MIN_LIGHTNESS, MAX_LIGHTNESS),
    c: Math.max(MIN_CHROMA, base.c + adjustment.c),
    h: rotateHue(base.h, adjustment.h),
  })
}

export function isAdjusted(adjustment: OklchAdjustment): boolean {
  return adjustment.l !== 0 || adjustment.c !== 0 || adjustment.h !== 0
}

function buildLinearGradient(colors: string[]): string {
  return `linear-gradient(to right, ${colors.join(', ')})`
}

function sampleAxisColors(stops: number, buildOklch: (fraction: number) => Oklch): string[] {
  const lastIndex = stops - 1

  return Array.from({ length: stops }, (_, index) =>
    oklchToHex(clampChromaToGamut(buildOklch(index / lastIndex))),
  )
}

export function buildLightnessGradient(chroma: number, hue: number): string {
  const colors = sampleAxisColors(LIGHTNESS_GRADIENT_STOPS, (fraction) => ({
    l: fraction,
    c: chroma,
    h: hue,
  }))

  return buildLinearGradient(colors)
}

export function buildChromaGradient(lightness: number, hue: number): string {
  const colors = sampleAxisColors(CHROMA_GRADIENT_STOPS, (fraction) => ({
    l: lightness,
    c: fraction * MAX_CHROMA_PREVIEW,
    h: hue,
  }))

  return buildLinearGradient(colors)
}

export function buildHueGradient(lightness: number, chroma: number): string {
  const colors = sampleAxisColors(HUE_GRADIENT_STOPS, (fraction) => ({
    l: lightness,
    c: chroma,
    h: fraction * FULL_HUE_CIRCLE,
  }))

  return buildLinearGradient(colors)
}
