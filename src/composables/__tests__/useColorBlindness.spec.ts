import { describe, it, expect } from 'vitest'
import {
  auditPaletteForCvd,
  CVD_CONFLICT_THRESHOLD,
  CVD_TYPES,
  describeContrastRegression,
  evaluateContrastUnderVision,
  findCvdConflicts,
  getCiede2000Distance,
  getOklabDistance,
  simulateCvdHex,
  simulateCvdRgb,
  simulatePaletteVariables,
  solveCvdSafeBrandAdjustments,
} from '../useColorBlindness'
import { generateStatusRoles } from '../useStatusPalette'
import { generateOnColorRoles } from '../useOnColorRoles'
import { generateHarmony } from '../useHarmonyGenerator'
import { hexToOklch, oklchToHex } from '../useColorMath'
import { applyAdjustment, NO_ADJUSTMENT } from '../useColorFineTuning'

describe('simulateCvdRgb / simulateCvdHex', () => {
  it('returns the exact input color in normal vision mode', () => {
    expect(simulateCvdHex('#3366cc', 'normal')).toBe('#3366cc')
    expect(simulateCvdRgb({ r: 51, g: 102, b: 204 }, 'normal')).toEqual({ r: 51, g: 102, b: 204 })
  })

  it('preserves pure black, pure white, and neutral grays across every CVD mode', () => {
    const neutrals = ['#000000', '#ffffff', '#808080', '#c4c4c4']

    for (const mode of CVD_TYPES) {
      for (const hex of neutrals) {
        expect(simulateCvdHex(hex, mode)).toBe(hex)
      }
    }
  })

  it('produces valid 6-digit hex colors within sRGB gamut for saturated primaries', () => {
    const primaries = ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#00ffff', '#ff00ff']

    for (const mode of CVD_TYPES) {
      for (const hex of primaries) {
        expect(simulateCvdHex(hex, mode)).toMatch(/^#[0-9a-f]{6}$/)
      }
    }
  })

  it('collapses red and green significantly closer together under protanopia and deuteranopia', () => {
    const red = '#ca5551'
    const green = '#31983d'
    const normalDistance = getOklabDistance(red, green)

    const protanDistance = getOklabDistance(
      simulateCvdHex(red, 'protanopia'),
      simulateCvdHex(green, 'protanopia'),
    )
    const deutanDistance = getOklabDistance(
      simulateCvdHex(red, 'deuteranopia'),
      simulateCvdHex(green, 'deuteranopia'),
    )

    expect(protanDistance).toBeLessThan(normalDistance * 0.6)
    expect(deutanDistance).toBeLessThan(0.05)
  })

  it('collapses blue-green and blue hues closer together under tritanopia', () => {
    const green = '#31983d'
    const blue = '#3a84ca'
    const normalDistance = getOklabDistance(green, blue)
    const tritanDistance = getOklabDistance(
      simulateCvdHex(green, 'tritanopia'),
      simulateCvdHex(blue, 'tritanopia'),
    )

    expect(tritanDistance).toBeLessThan(normalDistance * 0.3)
  })

  it('converts chromatic colors to pure neutral grays under achromatopsia', () => {
    const simulated = simulateCvdRgb({ r: 51, g: 102, b: 204 }, 'achromatopsia')

    expect(simulated.r).toBeCloseTo(simulated.g, 4)
    expect(simulated.g).toBeCloseTo(simulated.b, 4)
  })

  it('maps blue and yellow onto equal-RG dichromatic axes under Viénot protanopia and deuteranopia', () => {
    const simulatedProtan = simulateCvdRgb({ r: 199, g: 81, b: 56 }, 'protanopia')
    const simulatedDeutan = simulateCvdRgb({ r: 29, g: 138, b: 104 }, 'deuteranopia')

    expect(simulatedProtan.r).toBeCloseTo(simulatedProtan.g, 2)
    expect(simulatedDeutan.r).toBeCloseTo(simulatedDeutan.g, 2)
  })
})

describe('simulatePaletteVariables', () => {
  it('simulates every token without mutating the input record', () => {
    const original = { primary: '#3366cc', error: '#ca5551', 'on-primary': '#ffffff' }
    const simulated = simulatePaletteVariables(original, 'protanopia')

    expect(original.primary).toBe('#3366cc')
    expect(simulated['on-primary']).toBe('#ffffff')
    expect(simulated.error).not.toBe(original.error)
  })
})

describe('getOklabDistance / getCiede2000Distance', () => {
  it('returns 0 for identical colors and full range for black vs white', () => {
    expect(getOklabDistance('#3366cc', '#3366cc')).toBe(0)
    expect(getOklabDistance('#000000', '#ffffff')).toBeCloseTo(1, 2)
    expect(getCiede2000Distance('#3366cc', '#3366cc')).toBe(0)
    expect(getCiede2000Distance('#000000', '#ffffff')).toBeCloseTo(100, 0)
  })
})

describe('findCvdConflicts', () => {
  it('detects real red-green status collisions under deuteranopia', () => {
    const status = generateStatusRoles('light', 0)
    const entries = Object.entries(status).map(([key, hex]) => ({
      key,
      label: key.charAt(0).toUpperCase() + key.slice(1),
      hex,
    }))

    const conflicts = findCvdConflicts(entries, 'deuteranopia', 'status')
    const pairKeys = conflicts.map((conflict) => `${conflict.roleA.key}:${conflict.roleB.key}`)

    expect(pairKeys).toContain('success:error')
    expect(conflicts[0]!.distance).toBeLessThan(CVD_CONFLICT_THRESHOLD)
  })

  it('reports no brand conflicts for a well-separated cobalt + amber complementary pair across dichromacies', () => {
    const brandEntries = [
      { key: 'primary', label: 'Primary', hex: '#3366cc' },
      { key: 'secondary', label: 'Secondary', hex: '#c07a00' },
    ]

    expect(findCvdConflicts(brandEntries, 'protanopia', 'brand')).toHaveLength(0)
    expect(findCvdConflicts(brandEntries, 'deuteranopia', 'brand')).toHaveLength(0)
    expect(findCvdConflicts(brandEntries, 'tritanopia', 'brand')).toHaveLength(0)
  })

  it('sorts detected conflicts from smallest to largest simulated distance', () => {
    const status = generateStatusRoles('light', 0)
    const entries = Object.entries(status).map(([key, hex]) => ({
      key,
      label: key,
      hex,
    }))

    const conflicts = findCvdConflicts(entries, 'deuteranopia', 'status')

    for (let i = 1; i < conflicts.length; i++) {
      expect(conflicts[i]!.distance).toBeGreaterThanOrEqual(conflicts[i - 1]!.distance)
    }
  })
})

describe('evaluateContrastUnderVision', () => {
  it('detects WCAG AA contrast regression on red fills with dark text under protanopia', () => {
    const errorHex = generateStatusRoles('light', 0).error
    const onError = generateOnColorRoles({ error: errorHex })['on-error']!

    const [check] = evaluateContrastUnderVision(
      [{ label: 'Error', foreground: onError, background: errorHex, isRoleCheck: true }],
      'protanopia',
    )

    expect(check!.normalLevel).toBe('AA')
    expect(check!.level).toBe('Fail')
    expect(check!.isRegression).toBe(true)
    expect(check!.ratio).toBeLessThan(4.5)
    expect(check!.ratioDelta).toBeLessThan(0)
  })

  it('matches normal contrast ratios with zero delta in normal vision mode', () => {
    const [check] = evaluateContrastUnderVision(
      [{ label: 'Body text', foreground: '#111111', background: '#ffffff', isRoleCheck: false }],
      'normal',
    )

    expect(check!.ratio).toBeCloseTo(check!.normalRatio, 5)
    expect(check!.ratioDelta).toBe(0)
    expect(check!.isRegression).toBe(false)
  })
})

describe('auditPaletteForCvd', () => {
  it('combines brand conflicts, status conflicts, and simulated contrast checks into one audit', () => {
    const status = generateStatusRoles('light', 0)
    const onStatus = generateOnColorRoles(status)
    const brandEntries = [
      { key: 'primary', label: 'Primary', hex: '#3366cc' },
      { key: 'secondary', label: 'Secondary', hex: '#c07a00' },
    ]
    const statusEntries = Object.entries(status).map(([key, hex]) => ({
      key,
      label: key.charAt(0).toUpperCase() + key.slice(1),
      hex,
    }))
    const contrastPairs = statusEntries.map((entry) => ({
      label: entry.label,
      foreground: onStatus[`on-${entry.key}`]!,
      background: entry.hex,
      isRoleCheck: true,
    }))

    const protanAudit = auditPaletteForCvd('protanopia', brandEntries, statusEntries, contrastPairs)

    expect(protanAudit.brandConflicts).toHaveLength(0)
    expect(protanAudit.statusConflicts.length).toBeGreaterThan(0)
    expect(protanAudit.contrastRegressions.some((check) => check.label === 'Error')).toBe(true)
    expect(protanAudit.isDistinguishable).toBe(false)
    expect(protanAudit.statusConflicts[0]!.severityLabel).toBeTruthy()
    expect(protanAudit.statusConflicts[0]!.explanation).toContain('Protanopia')

    const errorRegression = protanAudit.contrastRegressions.find((check) => check.label === 'Error')!
    expect(describeContrastRegression(errorRegression, 'protanopia')).toContain('below 4.5:1 AA')
  })
})

describe('solveCvdSafeBrandAdjustments', () => {
  it('resolves brand conflicts and contrast regressions across all four CVD modes including achromatopsia', () => {
    const triadicCobalt = generateHarmony('triadic', hexToOklch('#3366cc'))
    const adjustments = solveCvdSafeBrandAdjustments(triadicCobalt)
    const fixedHexes = triadicCobalt.map((oklch, index) =>
      oklchToHex(applyAdjustment(oklch, adjustments[index] ?? NO_ADJUSTMENT)),
    )
    const onRoles = generateOnColorRoles(
      Object.fromEntries(fixedHexes.map((hex, index) => [`role-${index}`, hex])),
    )
    const brandEntries = fixedHexes.map((hex, index) => ({
      key: `role-${index}`,
      label: `Role ${index + 1}`,
      hex,
    }))
    const pairs = brandEntries.map((entry) => ({
      label: entry.label,
      foreground: onRoles[`on-${entry.key}`]!,
      background: entry.hex,
      isRoleCheck: true,
    }))

    expect(Object.keys(adjustments).length).toBeGreaterThan(0)

    for (const type of CVD_TYPES) {
      const audit = auditPaletteForCvd(type, brandEntries, [], pairs)
      expect(audit.brandConflicts).toHaveLength(0)
      expect(audit.contrastRegressions).toHaveLength(0)
    }
  })

  it('returns an empty adjustment map when a palette is already clearly separated in all four modes', () => {
    const wellSeparated = [hexToOklch('#1d4ed8'), hexToOklch('#facc15')]

    expect(solveCvdSafeBrandAdjustments(wellSeparated)).toEqual({})
  })
})
