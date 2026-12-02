import { clamp, dotProduct3, multiplyMatrix3, type Matrix3, type Vector3 } from '../helpers/math'
import {
  clampChromaToGamut,
  getContrastRatio,
  getWcagLevel,
  hexToOklch,
  hexToRgb,
  linearRgbToOklab,
  linearRgbToRgb,
  oklchToHex,
  rgbToHex,
  rgbToLinearRgb,
  WCAG_LUMINANCE_WEIGHTS,
  type LinearRgb,
  type Oklch,
  type RGB,
  type WcagLevel,
} from './useColorMath'
import { applyAdjustment, NO_ADJUSTMENT, type OklchAdjustment } from './useColorFineTuning'
import { generateOnColorRoles } from './useOnColorRoles'

export type DichromacyType = 'protanopia' | 'deuteranopia' | 'tritanopia'

export type CvdType = DichromacyType | 'achromatopsia'

export type VisionSimulationMode = 'normal' | CvdType

export const DICHROMACY_TYPES: readonly DichromacyType[] = [
  'protanopia',
  'deuteranopia',
  'tritanopia',
]

export const CVD_TYPES: readonly CvdType[] = [...DICHROMACY_TYPES, 'achromatopsia']

/**
 * Calibrated CIEDE2000 (DeltaE00) thresholds for reliable distinguishability between
 * separate UI roles (buttons, badges, alerts) — stricter than touching-swatch JND (~2.3).
 */
export const CVD_CONFLICT_THRESHOLD = 15
export const ACHROMATOPSIA_CONFLICT_THRESHOLD = 10

export function getConflictThreshold(type: CvdType): number {
  return type === 'achromatopsia' ? ACHROMATOPSIA_CONFLICT_THRESHOLD : CVD_CONFLICT_THRESHOLD
}

export interface CvdMetadata {
  id: CvdType
  label: string
  shortLabel: string
  description: string
  prevalence: string
  model: string
  isDichromacy: boolean
}

export const CVD_METADATA: Record<CvdType, CvdMetadata> = {
  protanopia: {
    id: 'protanopia',
    label: 'Protanopia',
    shortLabel: 'Red-blind',
    description: 'Missing L-cones; reds darken and collapse toward olive and yellow.',
    prevalence: '~1% of males',
    model: 'Viénot, Brettel & Mollon (1999)',
    isDichromacy: true,
  },
  deuteranopia: {
    id: 'deuteranopia',
    label: 'Deuteranopia',
    shortLabel: 'Green-blind',
    description: 'Missing M-cones; reds, ambers, and greens merge into yellow-brown.',
    prevalence: '~1% of males',
    model: 'Viénot, Brettel & Mollon (1999)',
    isDichromacy: true,
  },
  tritanopia: {
    id: 'tritanopia',
    label: 'Tritanopia',
    shortLabel: 'Blue-yellow',
    description: 'Missing S-cones; blues shift teal and yellows desaturate toward pink.',
    prevalence: '~0.01% overall',
    model: 'Brettel, Viénot & Mollon (1997)',
    isDichromacy: true,
  },
  achromatopsia: {
    id: 'achromatopsia',
    label: 'Achromatopsia',
    shortLabel: 'Monochrome',
    description: 'Total color blindness; only relative luminance distinguishes elements.',
    prevalence: '~0.003% overall',
    model: 'Rec.709 linear luminance',
    isDichromacy: false,
  },
}

export interface VisionModeOption {
  value: VisionSimulationMode
  label: string
  hint: string
}

export const VISION_MODE_OPTIONS: readonly VisionModeOption[] = [
  { value: 'normal', label: 'Normal vision', hint: 'Trichromatic' },
  ...CVD_TYPES.map((type) => ({
    value: type,
    label: CVD_METADATA[type].label,
    hint: CVD_METADATA[type].shortLabel,
  })),
]

export interface ColorRoleEntry {
  key: string
  label: string
  hex: string
}

export interface SimulatedRoleEntry extends ColorRoleEntry {
  simulatedHex: string
}

export type CvdConflictGroup = 'brand' | 'status' | 'brand-status'

export type CvdConflictSeverity = 'severe' | 'moderate' | 'borderline'

export interface CvdConflict {
  group: CvdConflictGroup
  roleA: SimulatedRoleEntry
  roleB: SimulatedRoleEntry
  distance: number
  normalDistance: number
  threshold: number
  severity: CvdConflictSeverity
  severityLabel: string
  explanation: string
  remedy: string
}

export interface ContrastPairInput {
  label: string
  foreground: string
  background: string
  isRoleCheck: boolean
}

export interface SimulatedContrastCheck extends ContrastPairInput {
  simulatedForeground: string
  simulatedBackground: string
  normalRatio: number
  normalLevel: WcagLevel
  ratio: number
  level: WcagLevel
  ratioDelta: number
  isRegression: boolean
}

export interface CvdTypeAudit {
  type: CvdType
  metadata: CvdMetadata
  threshold: number
  brandSwatches: SimulatedRoleEntry[]
  statusSwatches: SimulatedRoleEntry[]
  brandConflicts: CvdConflict[]
  statusConflicts: CvdConflict[]
  conflicts: CvdConflict[]
  crossGroupOverlaps: CvdConflict[]
  contrastChecks: SimulatedContrastCheck[]
  failingContrastChecks: SimulatedContrastCheck[]
  contrastRegressions: SimulatedContrastCheck[]
  isDistinguishable: boolean
}

// Viénot, Brettel & Mollon (1999) single-plane projections in linear sRGB (D65),
// derived from IEC 61966-2-1 sRGB -> CIE XYZ and Smith-Pokorny (1975) LMS fundamentals.
const VIENOT_PROTAN_MATRIX: Matrix3 = [
  [0.10889, 0.89111, 0],
  [0.10889, 0.89111, 0],
  [0.004472, -0.004472, 1],
]

const VIENOT_DEUTAN_MATRIX: Matrix3 = [
  [0.290306, 0.709694, 0],
  [0.290306, 0.709694, 0],
  [-0.021973, 0.021973, 1],
]

// Brettel, Viénot & Mollon (1997) two-half-plane Tritanopia projection in linear sRGB (D65),
// anchored at 660 nm (red wing, dot >= 0) and 485 nm (cyan wing, dot < 0), split through the
// neutral axis and missing S-cone axis so neutral grays are continuous and invariant.
const BRETTEL_TRITAN_SEPARATION_NORMAL: Vector3 = [0.792482, -0.566475, -0.226007]

const BRETTEL_TRITAN_WING_RED: Matrix3 = [
  [1.013542, 0.142682, -0.156224],
  [-0.011805, 0.875612, 0.136193],
  [0.077073, 0.812081, 0.110846],
]

const BRETTEL_TRITAN_WING_CYAN: Matrix3 = [
  [0.933342, 0.20001, -0.133352],
  [0.058111, 0.825635, 0.116254],
  [-0.379383, 1.13836, 0.241023],
]

// IEC 61966-2-1 linear sRGB -> CIE XYZ (D65)
const LINEAR_SRGB_TO_XYZ: Matrix3 = [
  [0.4124564, 0.3575761, 0.1804375],
  [0.2126729, 0.7151522, 0.072175],
  [0.0193339, 0.119192, 0.9503041],
]

const D65_WHITE_XYZ: Vector3 = [0.95047, 1.0, 1.08883]
const CIE_LAB_EPSILON = 216 / 24389
const CIE_LAB_KAPPA = 24389 / 27
const CIEDE2000_CHROMA_POWER_7 = 25 ** 7
const DEGREES_PER_CIRCLE = 360
const DEG_TO_RAD = Math.PI / 180

interface CieLab {
  L: number
  a: number
  b: number
}

function clampLinearChannel(channel: number): number {
  return clamp(channel, 0, 1)
}

function simulateLinearRgb({ r, g, b }: LinearRgb, mode: VisionSimulationMode): LinearRgb {
  if (mode === 'normal') return { r, g, b }

  const vector: Vector3 = [r, g, b]

  if (mode === 'achromatopsia') {
    const luminance = clampLinearChannel(dotProduct3(WCAG_LUMINANCE_WEIGHTS, vector))
    return { r: luminance, g: luminance, b: luminance }
  }

  let matrix: Matrix3
  if (mode === 'protanopia') {
    matrix = VIENOT_PROTAN_MATRIX
  } else if (mode === 'deuteranopia') {
    matrix = VIENOT_DEUTAN_MATRIX
  } else {
    matrix =
      dotProduct3(BRETTEL_TRITAN_SEPARATION_NORMAL, vector) >= 0
        ? BRETTEL_TRITAN_WING_RED
        : BRETTEL_TRITAN_WING_CYAN
  }

  const [simR, simG, simB] = multiplyMatrix3(matrix, vector)

  return {
    r: clampLinearChannel(simR),
    g: clampLinearChannel(simG),
    b: clampLinearChannel(simB),
  }
}

export function simulateCvdRgb(rgb: RGB, mode: VisionSimulationMode): RGB {
  if (mode === 'normal') return { ...rgb }

  return linearRgbToRgb(simulateLinearRgb(rgbToLinearRgb(rgb), mode))
}

export function simulateCvdHex(hex: string, mode: VisionSimulationMode): string {
  if (mode === 'normal') return hex

  return rgbToHex(simulateCvdRgb(hexToRgb(hex), mode))
}

export function simulatePaletteVariables(
  variables: Record<string, string>,
  mode: VisionSimulationMode,
): Record<string, string> {
  if (mode === 'normal') return { ...variables }

  return Object.fromEntries(
    Object.entries(variables).map(([role, hex]) => [role, simulateCvdHex(hex, mode)]),
  )
}

export function getOklabDistance(hexA: string, hexB: string): number {
  const labA = linearRgbToOklab(rgbToLinearRgb(hexToRgb(hexA)))
  const labB = linearRgbToOklab(rgbToLinearRgb(hexToRgb(hexB)))

  return Math.hypot(labA.l - labB.l, labA.a - labB.a, labA.b - labB.b)
}

function hexToCieLab(hex: string): CieLab {
  const { r, g, b } = rgbToLinearRgb(hexToRgb(hex))
  const [x, y, z] = multiplyMatrix3(LINEAR_SRGB_TO_XYZ, [r, g, b])
  const f = (t: number) => (t > CIE_LAB_EPSILON ? Math.cbrt(t) : (CIE_LAB_KAPPA * t + 16) / 116)

  const fx = f(x / D65_WHITE_XYZ[0])
  const fy = f(y / D65_WHITE_XYZ[1])
  const fz = f(z / D65_WHITE_XYZ[2])

  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  }
}

/**
 * Standard CIE DeltaE2000 perceptual color difference (Sharma, Wu & Dalal 2005).
 */
export function getCiede2000Distance(hexA: string, hexB: string): number {
  const { L: L1, a: a1, b: b1 } = hexToCieLab(hexA)
  const { L: L2, a: a2, b: b2 } = hexToCieLab(hexB)

  const c1 = Math.hypot(a1, b1)
  const c2 = Math.hypot(a2, b2)
  const cBar = (c1 + c2) / 2
  const cBar7 = cBar ** 7
  const gFactor = 0.5 * (1 - Math.sqrt(cBar7 / (cBar7 + CIEDE2000_CHROMA_POWER_7)))

  const a1Prime = (1 + gFactor) * a1
  const a2Prime = (1 + gFactor) * a2
  const c1Prime = Math.hypot(a1Prime, b1)
  const c2Prime = Math.hypot(a2Prime, b2)

  const h1Prime =
    c1Prime === 0 ? 0 : ((Math.atan2(b1, a1Prime) / DEG_TO_RAD) + DEGREES_PER_CIRCLE) % DEGREES_PER_CIRCLE
  const h2Prime =
    c2Prime === 0 ? 0 : ((Math.atan2(b2, a2Prime) / DEG_TO_RAD) + DEGREES_PER_CIRCLE) % DEGREES_PER_CIRCLE

  const deltaLPrime = L2 - L1
  const deltaCPrime = c2Prime - c1Prime

  let deltaHuePrime = 0
  if (c1Prime * c2Prime !== 0) {
    const hueDiff = h2Prime - h1Prime
    if (Math.abs(hueDiff) <= 180) {
      deltaHuePrime = hueDiff
    } else if (hueDiff > 180) {
      deltaHuePrime = hueDiff - DEGREES_PER_CIRCLE
    } else {
      deltaHuePrime = hueDiff + DEGREES_PER_CIRCLE
    }
  }

  const deltaHPrime = 2 * Math.sqrt(c1Prime * c2Prime) * Math.sin((deltaHuePrime * DEG_TO_RAD) / 2)

  const lBarPrime = (L1 + L2) / 2
  const cBarPrime = (c1Prime + c2Prime) / 2

  let hBarPrime = h1Prime + h2Prime
  if (c1Prime * c2Prime !== 0) {
    if (Math.abs(h1Prime - h2Prime) <= 180) {
      hBarPrime = (h1Prime + h2Prime) / 2
    } else if (h1Prime + h2Prime < DEGREES_PER_CIRCLE) {
      hBarPrime = (h1Prime + h2Prime + DEGREES_PER_CIRCLE) / 2
    } else {
      hBarPrime = (h1Prime + h2Prime - DEGREES_PER_CIRCLE) / 2
    }
  }

  const tFactor =
    1 -
    0.17 * Math.cos((hBarPrime - 30) * DEG_TO_RAD) +
    0.24 * Math.cos(2 * hBarPrime * DEG_TO_RAD) +
    0.32 * Math.cos((3 * hBarPrime + 6) * DEG_TO_RAD) -
    0.2 * Math.cos((4 * hBarPrime - 63) * DEG_TO_RAD)

  const deltaTheta = 30 * Math.exp(-(((hBarPrime - 275) / 25) ** 2))
  const cBarPrime7 = cBarPrime ** 7
  const rC = 2 * Math.sqrt(cBarPrime7 / (cBarPrime7 + CIEDE2000_CHROMA_POWER_7))
  const lBarMinus50Sq = (lBarPrime - 50) ** 2
  const sL = 1 + (0.015 * lBarMinus50Sq) / Math.sqrt(20 + lBarMinus50Sq)
  const sC = 1 + 0.045 * cBarPrime
  const sH = 1 + 0.015 * cBarPrime * tFactor
  const rT = -Math.sin(2 * deltaTheta * DEG_TO_RAD) * rC

  const lTerm = deltaLPrime / sL
  const cTerm = deltaCPrime / sC
  const hTerm = deltaHPrime / sH

  return Math.sqrt(lTerm ** 2 + cTerm ** 2 + hTerm ** 2 + rT * cTerm * hTerm)
}

function simulateRoleEntries(
  entries: readonly ColorRoleEntry[],
  type: CvdType,
): SimulatedRoleEntry[] {
  return entries.map((entry) => ({
    ...entry,
    simulatedHex: simulateCvdHex(entry.hex, type),
  }))
}

const SIMILAR_LIGHTNESS_DELTA = 0.08

function classifyConflictSeverity(
  distance: number,
  threshold: number,
): {
  severity: CvdConflictSeverity
  severityLabel: string
} {
  if (distance < threshold * 0.45) {
    return { severity: 'severe', severityLabel: 'Virtually identical' }
  }

  if (distance < threshold * 0.75) {
    return { severity: 'moderate', severityLabel: 'Very hard to tell apart' }
  }

  return { severity: 'borderline', severityLabel: 'Too similar in UI' }
}

function buildConflictExplanation(
  roleA: SimulatedRoleEntry,
  roleB: SimulatedRoleEntry,
  type: CvdType,
): string {
  const lightnessA = hexToOklch(roleA.hex).l
  const lightnessB = hexToOklch(roleB.hex).l
  const conditionLabel = CVD_METADATA[type].label

  if (Math.abs(lightnessA - lightnessB) < SIMILAR_LIGHTNESS_DELTA) {
    return `Both share almost the same lightness (L ${lightnessA.toFixed(2)} vs ${lightnessB.toFixed(2)}), so under ${conditionLabel} they merge into ${roleA.simulatedHex} and ${roleB.simulatedHex}.`
  }

  return `Under ${conditionLabel}, ${roleA.label} (${roleA.simulatedHex}) and ${roleB.label} (${roleB.simulatedHex}) shift along the same confusion axis.`
}

function buildConflictRemedy(group: CvdConflictGroup): string {
  if (group === 'status') {
    return 'Switch Status hues to CVD-safe or click Auto-fix to step lightness across status roles.'
  }

  if (group === 'brand-status') {
    return 'Avoid relying on color alone when placing this brand accent near this status indicator.'
  }

  return 'Separate Lightness (L) or Hue in Tune, or click Auto-fix to nudge brand roles automatically.'
}

export function describeContrastRegression(check: SimulatedContrastCheck, type: CvdType): string {
  const conditionLabel = CVD_METADATA[type].label

  return `${check.foreground} text on ${check.background} passes ${check.normalLevel} normally (${check.normalRatio.toFixed(1)}:1), but under ${conditionLabel} the fill shifts to ${check.simulatedBackground}, dropping contrast to ${check.ratio.toFixed(1)}:1 (below 4.5:1 AA).`
}

export function findCvdConflicts(
  entries: readonly ColorRoleEntry[],
  type: CvdType,
  group: CvdConflictGroup,
  threshold: number = getConflictThreshold(type),
): CvdConflict[] {
  const simulated = simulateRoleEntries(entries, type)
  const conflicts: CvdConflict[] = []

  for (let i = 0; i < simulated.length; i++) {
    const roleA = simulated[i]!
    for (let j = i + 1; j < simulated.length; j++) {
      const roleB = simulated[j]!
      const distance = getCiede2000Distance(roleA.simulatedHex, roleB.simulatedHex)

      if (distance < threshold) {
        const { severity, severityLabel } = classifyConflictSeverity(distance, threshold)

        conflicts.push({
          group,
          roleA,
          roleB,
          distance,
          normalDistance: getCiede2000Distance(roleA.hex, roleB.hex),
          threshold,
          severity,
          severityLabel,
          explanation: buildConflictExplanation(roleA, roleB, type),
          remedy: buildConflictRemedy(group),
        })
      }
    }
  }

  return conflicts.sort((a, b) => a.distance - b.distance)
}

function findCrossGroupOverlaps(
  brandEntries: readonly ColorRoleEntry[],
  statusEntries: readonly ColorRoleEntry[],
  type: CvdType,
  threshold: number,
): CvdConflict[] {
  const simulatedBrand = simulateRoleEntries(brandEntries, type)
  const simulatedStatus = simulateRoleEntries(statusEntries, type)
  const overlaps: CvdConflict[] = []

  for (const brandRole of simulatedBrand) {
    for (const statusRole of simulatedStatus) {
      const distance = getCiede2000Distance(brandRole.simulatedHex, statusRole.simulatedHex)
      if (distance < threshold) {
        const { severity, severityLabel } = classifyConflictSeverity(distance, threshold)

        overlaps.push({
          group: 'brand-status',
          roleA: brandRole,
          roleB: statusRole,
          distance,
          normalDistance: getCiede2000Distance(brandRole.hex, statusRole.hex),
          threshold,
          severity,
          severityLabel,
          explanation: buildConflictExplanation(brandRole, statusRole, type),
          remedy: buildConflictRemedy('brand-status'),
        })
      }
    }
  }

  return overlaps.sort((a, b) => a.distance - b.distance)
}

export function evaluateContrastUnderVision(
  pairs: readonly ContrastPairInput[],
  mode: VisionSimulationMode,
): SimulatedContrastCheck[] {
  return pairs.map((pair) => {
    const normalRatio = getContrastRatio(hexToRgb(pair.foreground), hexToRgb(pair.background))
    const normalLevel = getWcagLevel(normalRatio)
    const simulatedForeground = simulateCvdHex(pair.foreground, mode)
    const simulatedBackground = simulateCvdHex(pair.background, mode)
    const ratio =
      mode === 'normal'
        ? normalRatio
        : getContrastRatio(hexToRgb(simulatedForeground), hexToRgb(simulatedBackground))
    const level = getWcagLevel(ratio)

    return {
      ...pair,
      simulatedForeground,
      simulatedBackground,
      normalRatio,
      normalLevel,
      ratio,
      level,
      ratioDelta: ratio - normalRatio,
      isRegression: level === 'Fail' && normalLevel !== 'Fail',
    }
  })
}

export function auditPaletteForCvd(
  type: CvdType,
  brandEntries: readonly ColorRoleEntry[],
  statusEntries: readonly ColorRoleEntry[],
  contrastPairs: readonly ContrastPairInput[],
  threshold: number = getConflictThreshold(type),
): CvdTypeAudit {
  const brandSwatches = simulateRoleEntries(brandEntries, type)
  const statusSwatches = simulateRoleEntries(statusEntries, type)
  const brandConflicts = findCvdConflicts(brandEntries, type, 'brand', threshold)
  const statusConflicts = findCvdConflicts(statusEntries, type, 'status', threshold)
  const conflicts = [...brandConflicts, ...statusConflicts].sort((a, b) => a.distance - b.distance)
  const crossGroupOverlaps = findCrossGroupOverlaps(brandEntries, statusEntries, type, threshold)
  const contrastChecks = evaluateContrastUnderVision(contrastPairs, type)
  const failingContrastChecks = contrastChecks.filter((check) => check.level === 'Fail')
  const contrastRegressions = contrastChecks.filter((check) => check.isRegression)

  return {
    type,
    metadata: CVD_METADATA[type],
    threshold,
    brandSwatches,
    statusSwatches,
    brandConflicts,
    statusConflicts,
    conflicts,
    crossGroupOverlaps,
    contrastChecks,
    failingContrastChecks,
    contrastRegressions,
    isDistinguishable: conflicts.length === 0,
  }
}

const AUTO_FIX_DICHROMACY_TARGET = 20
const AUTO_FIX_DICHROMACY_MONO_TARGET = 16
const AUTO_FIX_ACHROMATOPSIA_TARGET = 12
const AUTO_FIX_ACHROMATOPSIA_MONO_TARGET = 10.5
const AUTO_FIX_MAX_ITERATIONS = 12
const AUTO_FIX_BASE_SLOT_PENALTY = 0.3
const AUTO_FIX_LIGHTNESS_CANDIDATES = [
  0, -0.08, 0.08, -0.14, 0.14, -0.22, 0.22, -0.3, 0.3, -0.38, 0.38, -0.46, 0.46, -0.54, 0.54,
] as const
const AUTO_FIX_HUE_CANDIDATES = [0, 22, -22, 44, -44] as const
const MONOCHROMATIC_HUE_EPSILON = 0.5

function isMonochromaticList(list: readonly Oklch[]): boolean {
  if (list.length <= 2) return false
  const firstHue = list[0]?.h ?? 0

  return list.every((color) => Math.abs(color.h - firstHue) < MONOCHROMATIC_HUE_EPSILON)
}

function hasSlotContrastRegression(hex: string): boolean {
  const onColor = generateOnColorRoles({ slot: hex })['on-slot']!
  const pair: ContrastPairInput[] = [
    { label: 'slot', foreground: onColor, background: hex, isRoleCheck: true },
  ]

  return CVD_TYPES.some(
    (type) => evaluateContrastUnderVision(pair, type)[0]?.isRegression === true,
  )
}

/**
 * Normalized margin against each CVD mode's target distance (1.0 means every mode
 * meets or exceeds its CIEDE2000 target; < 1.0 indicates the tightest shortfall).
 */
function getMinNormalizedPairMargin(
  hexA: string,
  hexB: string,
  dichromacyTarget: number,
  achromatopsiaTarget: number,
): number {
  let minMargin = Infinity

  for (const type of CVD_TYPES) {
    const target = type === 'achromatopsia' ? achromatopsiaTarget : dichromacyTarget
    const distance = getCiede2000Distance(simulateCvdHex(hexA, type), simulateCvdHex(hexB, type))
    const margin = distance / target
    if (margin < minMargin) minMargin = margin
  }

  return minMargin
}

function brandHexesPassAllModes(
  hexes: readonly string[],
  dichromacyTarget: number,
  achromatopsiaTarget: number,
): boolean {
  for (let i = 0; i < hexes.length; i++) {
    if (hasSlotContrastRegression(hexes[i]!)) return false

    for (let j = i + 1; j < hexes.length; j++) {
      if (getMinNormalizedPairMargin(hexes[i]!, hexes[j]!, dichromacyTarget, achromatopsiaTarget) < 1) {
        return false
      }
    }
  }

  return true
}

interface BrandSlotMove {
  index: number
  adjustment: OklchAdjustment
  hex: string
  minMargin: number
  cost: number
  solved: boolean
}

function pickBetterMove(
  current: BrandSlotMove | null,
  candidate: BrandSlotMove,
): BrandSlotMove {
  if (current === null) return candidate
  if (candidate.solved) {
    return !current.solved || candidate.cost < current.cost ? candidate : current
  }

  return !current.solved && candidate.minMargin > current.minMargin ? candidate : current
}

function findBestMoveForSlot(
  baseOklch: Oklch,
  hexes: readonly string[],
  targetIndex: number,
  hueCandidates: readonly number[],
  dichromacyTarget: number,
  achromatopsiaTarget: number,
): BrandSlotMove | null {
  let bestMove: BrandSlotMove | null = null

  for (const dh of hueCandidates) {
    for (const dl of AUTO_FIX_LIGHTNESS_CANDIDATES) {
      if (dl === 0 && dh === 0) continue

      const candidateAdjustment: OklchAdjustment = { l: dl, c: 0, h: dh }
      const candidateHex = oklchToHex(applyAdjustment(baseOklch, candidateAdjustment))
      if (hasSlotContrastRegression(candidateHex)) continue

      let minMargin = Infinity
      for (let otherIndex = 0; otherIndex < hexes.length; otherIndex++) {
        if (otherIndex === targetIndex) continue
        const margin = getMinNormalizedPairMargin(
          candidateHex,
          hexes[otherIndex]!,
          dichromacyTarget,
          achromatopsiaTarget,
        )
        if (margin < minMargin) minMargin = margin
      }

      const cost =
        Math.abs(dl) * 2 +
        Math.abs(dh) / 180 +
        (targetIndex === 0 ? AUTO_FIX_BASE_SLOT_PENALTY : 0)

      bestMove = pickBetterMove(bestMove, {
        index: targetIndex,
        adjustment: candidateAdjustment,
        hex: candidateHex,
        minMargin,
        cost,
        solved: minMargin >= 1,
      })
    }
  }

  return bestMove
}

function findBestBrandSlotMove(
  baseOklchList: readonly Oklch[],
  hexes: readonly string[],
  candidateIndices: readonly number[],
  hueCandidates: readonly number[],
  dichromacyTarget: number,
  achromatopsiaTarget: number,
): BrandSlotMove | null {
  let bestMove: BrandSlotMove | null = null

  for (const targetIndex of candidateIndices) {
    const slotMove = findBestMoveForSlot(
      baseOklchList[targetIndex]!,
      hexes,
      targetIndex,
      hueCandidates,
      dichromacyTarget,
      achromatopsiaTarget,
    )
    if (!slotMove) continue

    bestMove = pickBetterMove(bestMove, slotMove)
    if (slotMove.solved) return bestMove
  }

  return bestMove
}

/**
 * Computes minimal gamut-safe OKLCH fine-tune deltas for brand palette slots so
 * every brand pair stays clearly distinguishable (CIEDE2000 >= 20 in dichromacies,
 * >= 12 in Achromatopsia) and free of WCAG AA contrast drops across all four modes.
 */
export function solveCvdSafeBrandAdjustments(
  baseOklchList: readonly Oklch[],
): Record<number, OklchAdjustment> {
  const isMono = isMonochromaticList(baseOklchList)
  const dichromacyTarget = isMono ? AUTO_FIX_DICHROMACY_MONO_TARGET : AUTO_FIX_DICHROMACY_TARGET
  const achromatopsiaTarget = isMono
    ? AUTO_FIX_ACHROMATOPSIA_MONO_TARGET
    : AUTO_FIX_ACHROMATOPSIA_TARGET
  const hueCandidates: readonly number[] = isMono ? [0] : AUTO_FIX_HUE_CANDIDATES

  const adjustments: OklchAdjustment[] = baseOklchList.map(() => ({ ...NO_ADJUSTMENT }))
  const hexes = baseOklchList.map((oklch) => oklchToHex(clampChromaToGamut(oklch)))

  if (brandHexesPassAllModes(hexes, dichromacyTarget, achromatopsiaTarget)) return {}

  // Pass 1: resolve any per-slot WCAG contrast regressions under CVD via minimal lightness shifts.
  for (let i = 0; i < baseOklchList.length; i++) {
    if (!hasSlotContrastRegression(hexes[i]!)) continue

    for (const dl of AUTO_FIX_LIGHTNESS_CANDIDATES) {
      if (dl === 0) continue
      const candidateAdjustment: OklchAdjustment = { l: dl, c: 0, h: 0 }
      const candidateHex = oklchToHex(applyAdjustment(baseOklchList[i]!, candidateAdjustment))

      if (!hasSlotContrastRegression(candidateHex)) {
        adjustments[i] = candidateAdjustment
        hexes[i] = candidateHex
        break
      }
    }
  }

  // Pass 2: iteratively separate the tightest colliding brand pair across all 4 CVD modes,
  // preferring adjustments on secondary/tertiary slots so the base color stays intact when possible.
  for (let iteration = 0; iteration < AUTO_FIX_MAX_ITERATIONS; iteration++) {
    if (brandHexesPassAllModes(hexes, dichromacyTarget, achromatopsiaTarget)) break

    let worstI = -1
    let worstJ = -1
    let worstMargin = Infinity

    for (let i = 0; i < hexes.length; i++) {
      for (let j = i + 1; j < hexes.length; j++) {
        const margin = getMinNormalizedPairMargin(
          hexes[i]!,
          hexes[j]!,
          dichromacyTarget,
          achromatopsiaTarget,
        )
        if (margin < worstMargin) {
          worstMargin = margin
          worstI = i
          worstJ = j
        }
      }
    }

    if (worstI === -1 || worstMargin >= 1) break

    const bestMove = findBestBrandSlotMove(
      baseOklchList,
      hexes,
      [worstJ, worstI],
      hueCandidates,
      dichromacyTarget,
      achromatopsiaTarget,
    )
    if (!bestMove) break

    adjustments[bestMove.index] = bestMove.adjustment
    hexes[bestMove.index] = bestMove.hex
  }

  const result: Record<number, OklchAdjustment> = {}
  adjustments.forEach((adjustment, index) => {
    if (adjustment.l !== 0 || adjustment.c !== 0 || adjustment.h !== 0) {
      result[index] = adjustment
    }
  })

  return result
}
