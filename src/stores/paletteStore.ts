import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import { useColorMode, useLocalStorage } from '@vueuse/core'
import {
  clampChromaToGamut,
  getContrastRatio,
  getWcagLevel,
  hexToOklch,
  hexToRgb,
  oklchToHex,
  type WcagLevel,
} from '../composables/useColorMath'
import { generateHarmony, type HarmonyType } from '../composables/useHarmonyGenerator'
import {
  formatRoleLabel,
  getPaletteRoleNames,
  mapPaletteToRoles,
} from '../composables/useSemanticPalette'
import { generateNeutralRoles, type ThemeMode } from '../composables/useNeutralPalette'
import { generateAccessibleStatusRoles, generateStatusRoles } from '../composables/useStatusPalette'
import { generateOnColorRoles } from '../composables/useOnColorRoles'
import {
  applyAdjustment,
  isAdjusted,
  NO_ADJUSTMENT,
  type OklchAdjustment,
} from '../composables/useColorFineTuning'
import {
  auditPaletteForCvd,
  CVD_TYPES,
  evaluateContrastUnderVision,
  simulateCvdHex,
  simulatePaletteVariables,
  solveCvdSafeBrandAdjustments,
  type ColorRoleEntry,
  type ContrastPairInput,
  type CvdTypeAudit,
  type SimulatedContrastCheck,
  type VisionSimulationMode,
} from '../composables/useColorBlindness'

export type StatusHueMode = 'fixed' | 'dynamic' | 'accessible'

export type FineTuneAdjustments = Record<number, OklchAdjustment>

interface CvdFixSnapshot {
  statusHueMode: StatusHueMode
  fineTuneAdjustments: FineTuneAdjustments
}

export interface ContrastCheckResult {
  label: string
  foreground: string
  background: string
  ratio: number
  level: WcagLevel
  isRoleCheck: boolean
}

export interface SavedPalette {
  id: string
  baseColor: string
  harmonyType: HarmonyType
  statusHueMode: StatusHueMode
  fineTuneAdjustments: FineTuneAdjustments
  savedAt: string
}

const DEFAULT_BASE_COLOR = '#3366cc'
const DEFAULT_HARMONY_TYPE: HarmonyType = 'complementary'
const DEFAULT_STATUS_HUE_MODE: StatusHueMode = 'fixed'
export const MAX_HISTORY_LENGTH = 6
const MAX_SAVED_PALETTES = 20
const SAVED_PALETTES_STORAGE_KEY = 'palette-editor:saved-palettes'
const STATUS_HUE_REFERENCE = hexToOklch(DEFAULT_BASE_COLOR).h
const RANDOM_LIGHTNESS_MIN = 0.48
const RANDOM_LIGHTNESS_SPAN = 0.18
const RANDOM_CHROMA_MIN = 0.11
const RANDOM_CHROMA_SPAN = 0.09
const FULL_HUE_DEGREES = 360

function cloneFineTuneAdjustments(adjustments: FineTuneAdjustments): FineTuneAdjustments {
  return Object.fromEntries(
    Object.entries(adjustments).map(([index, adjustment]) => [Number(index), { ...adjustment }]),
  )
}

function pickActiveFineTuneAdjustments(
  adjustments: FineTuneAdjustments,
  paletteLength: number,
): FineTuneAdjustments {
  const active: FineTuneAdjustments = {}

  for (let index = 0; index < paletteLength; index++) {
    const adjustment = adjustments[index]
    if (adjustment && isAdjusted(adjustment)) {
      active[index] = { ...adjustment }
    }
  }

  return active
}

export const usePaletteStore = defineStore('palette', () => {
  const baseColor = ref(DEFAULT_BASE_COLOR)
  const harmonyType = ref<HarmonyType>(DEFAULT_HARMONY_TYPE)
  const statusHueMode = ref<StatusHueMode>(DEFAULT_STATUS_HUE_MODE)
  const history = ref<string[]>([])
  const fineTuneAdjustments = ref<FineTuneAdjustments>({})
  const visionSimulation = ref<VisionSimulationMode>('normal')
  const lastCvdFixSnapshot = ref<CvdFixSnapshot | null>(null)
  const savedPalettes = useLocalStorage<SavedPalette[]>(SAVED_PALETTES_STORAGE_KEY, [])
  const colorMode = useColorMode({ emitAuto: true })

  const paletteOklch = computed(() =>
    generateHarmony(harmonyType.value, hexToOklch(baseColor.value)),
  )

  const palette = computed(() =>
    paletteOklch.value.map((oklch, index) =>
      oklchToHex(applyAdjustment(oklch, fineTuneAdjustments.value[index] ?? NO_ADJUSTMENT)),
    ),
  )

  const semanticPalette = computed(() => mapPaletteToRoles(harmonyType.value, palette.value))

  const themeModePreference = computed(() => colorMode.value)
  const resolvedThemeMode = computed(() => colorMode.state.value)

  const statusHueShift = computed(() =>
    statusHueMode.value === 'dynamic' ? hexToOklch(baseColor.value).h - STATUS_HUE_REFERENCE : 0,
  )

  function buildStatusPalette(mode: ThemeMode) {
    if (statusHueMode.value === 'accessible') {
      return generateAccessibleStatusRoles(mode)
    }

    return generateStatusRoles(mode, statusHueShift.value)
  }

  function buildNeutralPalette(mode: ThemeMode) {
    return generateNeutralRoles(hexToOklch(baseColor.value), mode)
  }

  function buildThemeVariables(mode: ThemeMode): Record<string, string> {
    const statusRoles = buildStatusPalette(mode)
    const onColorRoles = generateOnColorRoles({ ...semanticPalette.value, ...statusRoles })
    const neutralRoles = buildNeutralPalette(mode)

    return {
      ...semanticPalette.value,
      ...statusRoles,
      ...onColorRoles,
      ...neutralRoles,
    }
  }

  const statusPalette = computed(() => buildStatusPalette(resolvedThemeMode.value))

  const onColorPalette = computed(() =>
    generateOnColorRoles({ ...semanticPalette.value, ...statusPalette.value }),
  )

  const neutralPalette = computed(() => buildNeutralPalette(resolvedThemeMode.value))

  const themeVariables = computed(() => buildThemeVariables(resolvedThemeMode.value))
  const lightThemeVariables = computed(() => buildThemeVariables('light'))
  const darkThemeVariables = computed(() => buildThemeVariables('dark'))

  const activeFineTuneAdjustments = computed(() =>
    pickActiveFineTuneAdjustments(fineTuneAdjustments.value, paletteOklch.value.length),
  )

  const activeFineTuneCount = computed(() => Object.keys(activeFineTuneAdjustments.value).length)

  const brandRoleEntries = computed<ColorRoleEntry[]>(() => {
    const roleNames = getPaletteRoleNames(harmonyType.value, palette.value.length)

    return palette.value.map((hex, index) => {
      const key = roleNames[index] ?? `color-${index + 1}`

      return { key, label: formatRoleLabel(key), hex }
    })
  })

  const statusRoleEntries = computed<ColorRoleEntry[]>(() =>
    Object.entries(statusPalette.value).map(([key, hex]) => ({
      key,
      label: formatRoleLabel(key),
      hex,
    })),
  )

  const contrastPairs = computed<ContrastPairInput[]>(() => {
    const rolePairs = [...brandRoleEntries.value, ...statusRoleEntries.value].map((entry) => {
      const foreground = onColorPalette.value[`on-${entry.key}`]
      if (foreground === undefined) {
        throw new Error(`Missing on-color for role "${entry.key}"`)
      }

      return {
        label: entry.label,
        foreground,
        background: entry.hex,
        isRoleCheck: true,
      }
    })

    const neutralPairs: ContrastPairInput[] = [
      {
        label: 'Body text',
        foreground: neutralPalette.value.text,
        background: neutralPalette.value.background,
        isRoleCheck: false,
      },
      {
        label: 'Text on surface',
        foreground: neutralPalette.value.text,
        background: neutralPalette.value.surface,
        isRoleCheck: false,
      },
    ]

    return [...rolePairs, ...neutralPairs]
  })

  const contrastChecks = computed<ContrastCheckResult[]>(() =>
    contrastPairs.value.map((pair) => {
      const ratio = getContrastRatio(hexToRgb(pair.foreground), hexToRgb(pair.background))

      return { ...pair, ratio, level: getWcagLevel(ratio) }
    }),
  )

  const activeContrastChecks = computed<SimulatedContrastCheck[]>(() =>
    evaluateContrastUnderVision(contrastPairs.value, visionSimulation.value),
  )

  const simulatedPalette = computed(() =>
    palette.value.map((hex) => simulateCvdHex(hex, visionSimulation.value)),
  )

  const simulatedSemanticPalette = computed(() =>
    simulatePaletteVariables(semanticPalette.value, visionSimulation.value),
  )

  const simulatedThemeVariables = computed(() =>
    simulatePaletteVariables(themeVariables.value, visionSimulation.value),
  )

  const cvdAudits = computed<CvdTypeAudit[]>(() =>
    CVD_TYPES.map((type) =>
      auditPaletteForCvd(
        type,
        brandRoleEntries.value,
        statusRoleEntries.value,
        contrastPairs.value,
      ),
    ),
  )

  const dichromacyIssueCount = computed(() =>
    cvdAudits.value
      .filter((audit) => audit.metadata.isDichromacy)
      .reduce(
        (total, audit) => total + audit.conflicts.length + audit.contrastRegressions.length,
        0,
      ),
  )

  const achromatopsiaIssueCount = computed(() =>
    cvdAudits.value
      .filter((audit) => !audit.metadata.isDichromacy)
      .reduce(
        (total, audit) => total + audit.conflicts.length + audit.contrastRegressions.length,
        0,
      ),
  )

  const totalCvdIssueCount = computed(
    () => dichromacyIssueCount.value + achromatopsiaIssueCount.value,
  )

  const affectedDichromacyCount = computed(
    () =>
      cvdAudits.value.filter(
        (audit) =>
          audit.metadata.isDichromacy &&
          (audit.conflicts.length > 0 || audit.contrastRegressions.length > 0),
      ).length,
  )

  const canUndoCvdFix = computed(() => lastCvdFixSnapshot.value !== null)

  function clearCvdFixSnapshot() {
    lastCvdFixSnapshot.value = null
  }

  function pushToHistory(previousHex: string, activeHex = baseColor.value) {
    const normalizedPrev = previousHex.toLowerCase()
    const normalizedActive = activeHex.toLowerCase()
    if (normalizedPrev === normalizedActive) return

    const deduped = history.value.filter(
      (entry) => entry !== normalizedPrev && entry !== normalizedActive,
    )
    history.value = [normalizedPrev, ...deduped].slice(0, MAX_HISTORY_LENGTH)
  }

  function setBaseColor(hex: string, options?: { recordHistory?: boolean }) {
    const normalized = hex.toLowerCase()
    if (normalized === baseColor.value) return

    clearCvdFixSnapshot()
    if (options?.recordHistory !== false) {
      pushToHistory(baseColor.value, normalized)
    }
    baseColor.value = normalized
  }

  function setHarmonyType(type: HarmonyType) {
    clearCvdFixSnapshot()
    harmonyType.value = type
  }

  function setStatusHueMode(mode: StatusHueMode) {
    clearCvdFixSnapshot()
    statusHueMode.value = mode
  }

  function setFineTuneAdjustment(index: number, adjustment: OklchAdjustment) {
    if (!isAdjusted(adjustment)) {
      resetFineTuneAdjustment(index)
      return
    }

    clearCvdFixSnapshot()
    fineTuneAdjustments.value = { ...fineTuneAdjustments.value, [index]: { ...adjustment } }
  }

  function resetFineTuneAdjustment(index: number) {
    if (!(index in fineTuneAdjustments.value)) return

    clearCvdFixSnapshot()
    const next = { ...fineTuneAdjustments.value }
    delete next[index]
    fineTuneAdjustments.value = next
  }

  function resetAllFineTuneAdjustments() {
    clearCvdFixSnapshot()
    fineTuneAdjustments.value = {}
  }

  function autoFixForColorBlindness() {
    if (totalCvdIssueCount.value === 0) return

    const statusLabels = new Set(statusRoleEntries.value.map((entry) => entry.label))
    const brandLabels = new Set(brandRoleEntries.value.map((entry) => entry.label))

    const needsStatusFix = cvdAudits.value.some(
      (audit) =>
        audit.statusConflicts.length > 0 ||
        audit.contrastRegressions.some((check) => statusLabels.has(check.label)),
    )
    const needsBrandFix = cvdAudits.value.some(
      (audit) =>
        audit.brandConflicts.length > 0 ||
        audit.contrastRegressions.some((check) => brandLabels.has(check.label)),
    )

    lastCvdFixSnapshot.value = {
      statusHueMode: statusHueMode.value,
      fineTuneAdjustments: cloneFineTuneAdjustments(fineTuneAdjustments.value),
    }

    if (needsStatusFix) {
      statusHueMode.value = 'accessible'
    }

    if (needsBrandFix) {
      fineTuneAdjustments.value = solveCvdSafeBrandAdjustments(paletteOklch.value)
    }
  }

  function undoCvdAutoFix() {
    if (!lastCvdFixSnapshot.value) return

    const snapshot = lastCvdFixSnapshot.value
    statusHueMode.value = snapshot.statusHueMode
    fineTuneAdjustments.value = cloneFineTuneAdjustments(snapshot.fineTuneAdjustments)
    lastCvdFixSnapshot.value = null
  }

  function isSameAsCurrentPalette(saved: SavedPalette) {
    const savedActiveAdjustments = pickActiveFineTuneAdjustments(
      saved.fineTuneAdjustments ?? {},
      paletteOklch.value.length,
    )

    return (
      saved.baseColor === baseColor.value &&
      saved.harmonyType === harmonyType.value &&
      saved.statusHueMode === statusHueMode.value &&
      JSON.stringify(savedActiveAdjustments) === JSON.stringify(activeFineTuneAdjustments.value)
    )
  }

  const isCurrentPaletteSaved = computed(() => savedPalettes.value.some(isSameAsCurrentPalette))

  function randomizeBaseColor() {
    const candidate = clampChromaToGamut({
      l: RANDOM_LIGHTNESS_MIN + Math.random() * RANDOM_LIGHTNESS_SPAN,
      c: RANDOM_CHROMA_MIN + Math.random() * RANDOM_CHROMA_SPAN,
      h: Math.random() * FULL_HUE_DEGREES,
    })

    setBaseColor(oklchToHex(candidate))
  }

  function saveCurrentPalette() {
    if (isCurrentPaletteSaved.value) return

    const entry: SavedPalette = {
      id: crypto.randomUUID(),
      baseColor: baseColor.value,
      harmonyType: harmonyType.value,
      statusHueMode: statusHueMode.value,
      fineTuneAdjustments: activeFineTuneAdjustments.value,
      savedAt: new Date().toISOString(),
    }

    savedPalettes.value = [entry, ...savedPalettes.value].slice(0, MAX_SAVED_PALETTES)
  }

  function loadSavedPalette(id: string) {
    const entry = savedPalettes.value.find((saved) => saved.id === id)
    if (!entry) return

    setBaseColor(entry.baseColor)
    setHarmonyType(entry.harmonyType)
    setStatusHueMode(entry.statusHueMode)
    fineTuneAdjustments.value = cloneFineTuneAdjustments(entry.fineTuneAdjustments ?? {})
  }

  function deleteSavedPalette(id: string) {
    savedPalettes.value = savedPalettes.value.filter((saved) => saved.id !== id)
  }

  function setThemeMode(mode: ThemeMode | 'auto') {
    colorMode.value = mode
  }

  function setVisionSimulation(mode: VisionSimulationMode) {
    visionSimulation.value = mode
  }

  function resetVisionSimulation() {
    visionSimulation.value = 'normal'
  }

  return {
    baseColor,
    harmonyType,
    statusHueMode,
    history,
    fineTuneAdjustments,
    activeFineTuneAdjustments,
    activeFineTuneCount,
    visionSimulation,
    savedPalettes,
    paletteOklch,
    palette,
    simulatedPalette,
    semanticPalette,
    simulatedSemanticPalette,
    statusPalette,
    onColorPalette,
    neutralPalette,
    themeVariables,
    simulatedThemeVariables,
    lightThemeVariables,
    darkThemeVariables,
    contrastChecks,
    activeContrastChecks,
    cvdAudits,
    dichromacyIssueCount,
    achromatopsiaIssueCount,
    totalCvdIssueCount,
    affectedDichromacyCount,
    canUndoCvdFix,
    themeModePreference,
    resolvedThemeMode,
    isCurrentPaletteSaved,
    setBaseColor,
    recordBaseColorHistory: pushToHistory,
    randomizeBaseColor,
    setHarmonyType,
    setStatusHueMode,
    setFineTuneAdjustment,
    resetFineTuneAdjustment,
    resetAllFineTuneAdjustments,
    setThemeMode,
    setVisionSimulation,
    resetVisionSimulation,
    autoFixForColorBlindness,
    undoCvdAutoFix,
    saveCurrentPalette,
    loadSavedPalette,
    deleteSavedPalette,
  }
})
