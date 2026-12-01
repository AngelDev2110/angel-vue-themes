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
import { formatRoleLabel, mapPaletteToRoles } from '../composables/useSemanticPalette'
import { generateNeutralRoles, type ThemeMode } from '../composables/useNeutralPalette'
import { generateStatusRoles } from '../composables/useStatusPalette'
import { generateOnColorRoles } from '../composables/useOnColorRoles'
import {
  applyAdjustment,
  NO_ADJUSTMENT,
  type OklchAdjustment,
} from '../composables/useColorFineTuning'

export type StatusHueMode = 'fixed' | 'dynamic'

export type FineTuneAdjustments = Record<number, OklchAdjustment>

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
const MAX_HISTORY_LENGTH = 10
const MAX_SAVED_PALETTES = 20
const SAVED_PALETTES_STORAGE_KEY = 'palette-editor:saved-palettes'
const STATUS_HUE_REFERENCE = hexToOklch(DEFAULT_BASE_COLOR).h
const RANDOM_LIGHTNESS_MIN = 0.48
const RANDOM_LIGHTNESS_SPAN = 0.18
const RANDOM_CHROMA_MIN = 0.11
const RANDOM_CHROMA_SPAN = 0.09
const FULL_HUE_DEGREES = 360

export const usePaletteStore = defineStore('palette', () => {
  const baseColor = ref(DEFAULT_BASE_COLOR)
  const harmonyType = ref<HarmonyType>(DEFAULT_HARMONY_TYPE)
  const statusHueMode = ref<StatusHueMode>(DEFAULT_STATUS_HUE_MODE)
  const history = ref<string[]>([])
  const fineTuneAdjustments = ref<FineTuneAdjustments>({})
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

  const contrastChecks = computed<ContrastCheckResult[]>(() => {
    const fills = { ...semanticPalette.value, ...statusPalette.value }
    const rolePairs = Object.entries(fills).map(([role, background]) => {
      const foreground = onColorPalette.value[`on-${role}`]
      if (foreground === undefined) {
        throw new Error(`Missing on-color for role "${role}"`)
      }

      return {
        label: formatRoleLabel(role),
        foreground,
        background,
        isRoleCheck: true,
      }
    })

    const neutralPairs = [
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

    return [...rolePairs, ...neutralPairs].map((pair) => {
      const ratio = getContrastRatio(hexToRgb(pair.foreground), hexToRgb(pair.background))

      return { ...pair, ratio, level: getWcagLevel(ratio) }
    })
  })

  function pushToHistory(hex: string) {
    if (history.value[0] === hex) return

    history.value = [hex, ...history.value].slice(0, MAX_HISTORY_LENGTH)
  }

  function setBaseColor(hex: string) {
    if (hex === baseColor.value) return

    pushToHistory(baseColor.value)
    baseColor.value = hex
  }

  function setHarmonyType(type: HarmonyType) {
    harmonyType.value = type
  }

  function setStatusHueMode(mode: StatusHueMode) {
    statusHueMode.value = mode
  }

  function setFineTuneAdjustment(index: number, adjustment: OklchAdjustment) {
    fineTuneAdjustments.value = { ...fineTuneAdjustments.value, [index]: adjustment }
  }

  function resetFineTuneAdjustment(index: number) {
    if (!(index in fineTuneAdjustments.value)) return

    const next = { ...fineTuneAdjustments.value }
    delete next[index]
    fineTuneAdjustments.value = next
  }

  function resetAllFineTuneAdjustments() {
    fineTuneAdjustments.value = {}
  }

  function isSameAsCurrentPalette(saved: SavedPalette) {
    return (
      saved.baseColor === baseColor.value &&
      saved.harmonyType === harmonyType.value &&
      saved.statusHueMode === statusHueMode.value &&
      JSON.stringify(saved.fineTuneAdjustments) === JSON.stringify(fineTuneAdjustments.value)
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
      fineTuneAdjustments: fineTuneAdjustments.value,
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
    fineTuneAdjustments.value = entry.fineTuneAdjustments ?? {}
  }

  function deleteSavedPalette(id: string) {
    savedPalettes.value = savedPalettes.value.filter((saved) => saved.id !== id)
  }

  function setThemeMode(mode: ThemeMode | 'auto') {
    colorMode.value = mode
  }

  return {
    baseColor,
    harmonyType,
    statusHueMode,
    history,
    fineTuneAdjustments,
    savedPalettes,
    paletteOklch,
    palette,
    semanticPalette,
    statusPalette,
    onColorPalette,
    neutralPalette,
    themeVariables,
    lightThemeVariables,
    darkThemeVariables,
    contrastChecks,
    themeModePreference,
    resolvedThemeMode,
    isCurrentPaletteSaved,
    setBaseColor,
    randomizeBaseColor,
    setHarmonyType,
    setStatusHueMode,
    setFineTuneAdjustment,
    resetFineTuneAdjustment,
    resetAllFineTuneAdjustments,
    setThemeMode,
    saveCurrentPalette,
    loadSavedPalette,
    deleteSavedPalette,
  }
})
