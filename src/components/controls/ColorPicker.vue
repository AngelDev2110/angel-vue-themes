<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Shuffle } from '@lucide/vue'
import {
  MAX_HISTORY_LENGTH,
  usePaletteStore,
  type StatusHueMode,
} from '../../stores/paletteStore'
import { HARMONY_TYPES, type HarmonyType } from '../../composables/useHarmonyGenerator'
import { hexToOklch, normalizeHexColor, roundHue } from '../../composables/useColorMath'
import { getNextRovingIndex } from '../../helpers/keyboard'
import AppSegmentedControl from './AppSegmentedControl.vue'
import AppChipButton from './AppChipButton.vue'
import ImageColorExtractor from './ImageColorExtractor.vue'

interface StarterSeed {
  name: string
  hex: string
}

const STARTER_SEEDS: readonly StarterSeed[] = [
  { name: 'Cobalt', hex: '#3366cc' },
  { name: 'Terracotta', hex: '#c75138' },
  { name: 'Emerald', hex: '#1d8a68' },
  { name: 'Plum', hex: '#7c4ab8' },
  { name: 'Amber', hex: '#c27c1a' },
  { name: 'Slate', hex: '#4b637c' },
]

const STATUS_HUE_MODE_OPTIONS: { value: StatusHueMode; label: string }[] = [
  { value: 'fixed', label: 'fixed' },
  { value: 'dynamic', label: 'dynamic' },
  { value: 'accessible', label: 'CVD-safe' },
]

const STATUS_HUE_MODE_HINT: Record<StatusHueMode, string> = {
  fixed: 'Standard semantic anchors',
  dynamic: 'Rotated with base hue',
  accessible: 'Stepped lightness & hues for color blindness',
}

const store = usePaletteStore()
const hexDraft = ref(store.baseColor)
const isHexInvalid = ref(false)
const hexFeedback = ref('')
const pickerStartColor = ref<string | null>(null)
const harmonyButtonRefs = ref<HTMLButtonElement[]>([])

const HEX_ALLOWED_CHARS = /^#?[0-9a-f]*$/i
const FULL_HEX_DIGIT_COUNT = 6

watch(
  () => store.baseColor,
  (nextHex) => {
    hexDraft.value = nextHex
    isHexInvalid.value = false
    hexFeedback.value = ''
  },
)

const oklch = computed(() => hexToOklch(store.baseColor))
const recentColors = computed(() => store.history.slice(0, MAX_HISTORY_LENGTH))

function onBaseColorInput(event: Event) {
  if (pickerStartColor.value === null) {
    pickerStartColor.value = store.baseColor
  }
  store.setBaseColor((event.target as HTMLInputElement).value, { recordHistory: false })
}

function onBaseColorCommit(event: Event) {
  const nextHex = (event.target as HTMLInputElement).value
  const origin = pickerStartColor.value
  pickerStartColor.value = null

  if (origin !== null) {
    store.setBaseColor(nextHex, { recordHistory: false })
    store.recordBaseColorHistory(origin)
    return
  }

  store.setBaseColor(nextHex)
}

function onHexInput(event: Event) {
  const value = (event.target as HTMLInputElement).value
  hexDraft.value = value

  const trimmed = value.trim()
  const digitCount = trimmed.replace(/^#/, '').length
  const normalized = digitCount === FULL_HEX_DIGIT_COUNT ? normalizeHexColor(trimmed) : null

  if (normalized) {
    isHexInvalid.value = false
    hexFeedback.value = ''
    store.setBaseColor(normalized)
    return
  }

  isHexInvalid.value =
    trimmed.length > 0 && (!HEX_ALLOWED_CHARS.test(trimmed) || digitCount >= FULL_HEX_DIGIT_COUNT)
  hexFeedback.value = ''
}

function onHexCommit() {
  const normalized = normalizeHexColor(hexDraft.value)

  if (normalized) {
    isHexInvalid.value = false
    hexFeedback.value = ''
    hexDraft.value = normalized
    store.setBaseColor(normalized)
    return
  }

  isHexInvalid.value = false
  hexDraft.value = store.baseColor
  hexFeedback.value = `Invalid hex color — reverted to ${store.baseColor}.`
}

function onHarmonyTypeChange(type: HarmonyType) {
  store.setHarmonyType(type)
}

function onHarmonyKeydown(event: KeyboardEvent, currentIndex: number) {
  const nextIndex = getNextRovingIndex(event.key, currentIndex, HARMONY_TYPES.length)
  if (nextIndex === null) return

  event.preventDefault()
  const nextType = HARMONY_TYPES[nextIndex]
  if (!nextType) return

  store.setHarmonyType(nextType)
  harmonyButtonRefs.value[nextIndex]?.focus()
}

function onStatusHueModeChange(value: string) {
  store.setStatusHueMode(value as StatusHueMode)
}
</script>

<template>
  <div class="color-picker">
    <div class="color-picker__field">
      <div class="color-picker__label-row">
        <label for="base-color-hex" class="color-picker__label">Base color</label>
        <span class="color-picker__oklch">
          L {{ oklch.l.toFixed(2) }} &middot; C {{ oklch.c.toFixed(2) }} &middot; H
          {{ roundHue(oklch.h) }}&deg;
        </span>
      </div>

      <div class="color-picker__input-row">
        <div
          class="color-picker__hex-control"
          :class="{ 'color-picker__hex-control--invalid': isHexInvalid }"
        >
          <input
            id="base-color"
            type="color"
            :value="store.baseColor"
            aria-label="Pick base color"
            class="color-picker__swatch"
            @input="onBaseColorInput"
            @change="onBaseColorCommit"
          />
          <input
            id="base-color-hex"
            type="text"
            :value="hexDraft"
            spellcheck="false"
            autocomplete="off"
            :aria-invalid="isHexInvalid ? 'true' : undefined"
            :aria-describedby="hexFeedback ? 'base-color-hex-feedback' : undefined"
            class="color-picker__hex-input"
            @input="onHexInput"
            @blur="onHexCommit"
            @keydown.enter="onHexCommit"
          />
        </div>

        <AppChipButton
          class="color-picker__random"
          aria-label="Generate random base color"
          @click="store.randomizeBaseColor"
        >
          <Shuffle class="color-picker__icon" aria-hidden="true" />
          Random
        </AppChipButton>

        <ImageColorExtractor />
      </div>

      <p
        v-if="hexFeedback"
        id="base-color-hex-feedback"
        class="color-picker__feedback"
        role="status"
      >
        {{ hexFeedback }}
      </p>

      <div class="color-picker__seeds">
        <div class="color-picker__seed-group">
          <span class="color-picker__micro-label">Presets</span>
          <div class="color-picker__seed-list">
            <button
              v-for="seed in STARTER_SEEDS"
              :key="seed.hex"
              type="button"
              class="color-picker__seed"
              :class="{ 'color-picker__seed--active': store.baseColor === seed.hex }"
              :style="{ backgroundColor: seed.hex }"
              :title="`${seed.name} (${seed.hex})`"
              :aria-label="`Use ${seed.name} (${seed.hex})`"
              @click="store.setBaseColor(seed.hex)"
            />
          </div>
        </div>

        <div v-if="recentColors.length > 0" class="color-picker__seed-group">
          <span class="color-picker__micro-label">Recent</span>
          <div class="color-picker__seed-list">
            <button
              v-for="hex in recentColors"
              :key="hex"
              type="button"
              class="color-picker__seed"
              :style="{ backgroundColor: hex }"
              :title="`Restore ${hex}`"
              :aria-label="`Restore recent color ${hex}`"
              @click="store.setBaseColor(hex)"
            />
          </div>
        </div>
      </div>
    </div>

    <div class="color-picker__field">
      <span id="harmony-type" class="color-picker__label">Harmony</span>
      <div class="harmony-grid" role="radiogroup" aria-labelledby="harmony-type">
        <button
          v-for="(type, index) in HARMONY_TYPES"
          :key="type"
          ref="harmonyButtonRefs"
          type="button"
          role="radio"
          :aria-checked="store.harmonyType === type"
          :tabindex="store.harmonyType === type ? 0 : -1"
          class="harmony-tile"
          :class="{ 'harmony-tile--active': store.harmonyType === type }"
          @click="onHarmonyTypeChange(type)"
          @keydown="onHarmonyKeydown($event, index)"
        >
          <svg viewBox="0 0 18 18" class="harmony-tile__glyph" fill="none" aria-hidden="true">
            <template v-if="type === 'complementary'">
              <circle
                cx="9"
                cy="9"
                r="6.5"
                stroke="currentColor"
                stroke-opacity="0.35"
                stroke-width="1.2"
              />
              <line x1="9" y1="2.5" x2="9" y2="15.5" stroke="currentColor" stroke-width="1.2" />
              <circle cx="9" cy="2.5" r="2" fill="currentColor" />
              <circle cx="9" cy="15.5" r="1.7" fill="currentColor" />
            </template>

            <template v-else-if="type === 'analogous'">
              <circle
                cx="9"
                cy="9"
                r="6.5"
                stroke="currentColor"
                stroke-opacity="0.35"
                stroke-width="1.2"
              />
              <path
                d="M5.75 3.37 A6.5 6.5 0 0 1 12.25 3.37"
                stroke="currentColor"
                stroke-width="1.4"
              />
              <circle cx="9" cy="2.5" r="2" fill="currentColor" />
              <circle cx="5.75" cy="3.37" r="1.5" fill="currentColor" />
              <circle cx="12.25" cy="3.37" r="1.5" fill="currentColor" />
            </template>

            <template v-else-if="type === 'triadic'">
              <circle
                cx="9"
                cy="9"
                r="6.5"
                stroke="currentColor"
                stroke-opacity="0.35"
                stroke-width="1.2"
              />
              <polygon
                points="9,2.5 14.63,12.25 3.37,12.25"
                stroke="currentColor"
                stroke-width="1.2"
              />
              <circle cx="9" cy="2.5" r="2" fill="currentColor" />
              <circle cx="14.63" cy="12.25" r="1.6" fill="currentColor" />
              <circle cx="3.37" cy="12.25" r="1.6" fill="currentColor" />
            </template>

            <template v-else-if="type === 'split-complementary'">
              <circle
                cx="9"
                cy="9"
                r="6.5"
                stroke="currentColor"
                stroke-opacity="0.35"
                stroke-width="1.2"
              />
              <path
                d="M9 2.5 L9 9 L5.75 14.63 M9 9 L12.25 14.63"
                stroke="currentColor"
                stroke-width="1.2"
              />
              <circle cx="9" cy="2.5" r="2" fill="currentColor" />
              <circle cx="5.75" cy="14.63" r="1.6" fill="currentColor" />
              <circle cx="12.25" cy="14.63" r="1.6" fill="currentColor" />
            </template>

            <template v-else>
              <rect
                x="2"
                y="4"
                width="2.2"
                height="10"
                rx="1"
                fill="currentColor"
                fill-opacity="0.28"
              />
              <rect
                x="5"
                y="4"
                width="2.2"
                height="10"
                rx="1"
                fill="currentColor"
                fill-opacity="0.52"
              />
              <rect x="8" y="3" width="2.4" height="12" rx="1" fill="currentColor" />
              <rect
                x="11.2"
                y="4"
                width="2.2"
                height="10"
                rx="1"
                fill="currentColor"
                fill-opacity="0.72"
              />
              <rect
                x="14.2"
                y="4"
                width="2.2"
                height="10"
                rx="1"
                fill="currentColor"
                fill-opacity="0.4"
              />
            </template>
          </svg>
          <span class="harmony-tile__label">{{ type }}</span>
        </button>
      </div>
    </div>

    <div class="color-picker__field color-picker__field--inline">
      <div class="color-picker__inline-meta">
        <span id="status-hue-mode" class="color-picker__label">Status hues</span>
        <span class="color-picker__hint">
          {{ STATUS_HUE_MODE_HINT[store.statusHueMode] }}
        </span>
      </div>
      <AppSegmentedControl
        :options="STATUS_HUE_MODE_OPTIONS"
        :model-value="store.statusHueMode"
        aria-labelledby="status-hue-mode"
        @update:model-value="onStatusHueModeChange"
      />
    </div>
  </div>
</template>

<style scoped>
.color-picker {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.color-picker__field {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.color-picker__field--inline {
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding-top: 0.25rem;
}

.color-picker__inline-meta {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}

.color-picker__label-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
}

.color-picker__label {
  font-family: var(--font-sans);
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--color-text);
}

.color-picker__hint {
  font-size: 0.74rem;
  color: var(--text-muted);
}

.color-picker__oklch {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-variant-numeric: tabular-nums;
  color: var(--text-muted);
}

.color-picker__input-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.color-picker__hex-control {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  height: var(--control-height-sm);
  padding: 0 0.55rem 0 0.25rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-control);
  background-color: var(--color-surface);
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}

.color-picker__hex-control:has(.color-picker__hex-input:focus-visible) {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
  border-color: var(--focus-ring);
  box-shadow: 0 0 0 3px color-mix(in oklab, var(--focus-ring) 18%, transparent);
}

.color-picker__hex-control--invalid {
  border-color: var(--color-error);
}

.color-picker__feedback {
  margin: 0;
  font-size: 0.74rem;
  color: color-mix(in oklab, var(--color-error) var(--status-text-weight), var(--color-text));
}

.color-picker__swatch {
  width: 1.5rem;
  height: 1.5rem;
  padding: 0;
  border: 1px solid color-mix(in oklch, var(--color-text) 14%, transparent);
  border-radius: var(--radius-xs);
  background: none;
  cursor: pointer;
  overflow: hidden;
  flex-shrink: 0;
}

.color-picker__swatch::-webkit-color-swatch-wrapper {
  padding: 0;
}

.color-picker__swatch::-webkit-color-swatch {
  border: none;
  border-radius: 2px;
}

.color-picker__swatch::-moz-color-swatch {
  border: none;
  border-radius: 2px;
}

.color-picker__hex-input {
  width: 5.25rem;
  height: 100%;
  min-height: 1.5rem;
  border: none;
  background: transparent;
  color: var(--color-text);
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.01em;
}

.color-picker__hex-input:focus-visible {
  outline: none;
}

.color-picker__icon {
  width: 0.875rem;
  height: 0.875rem;
  flex-shrink: 0;
}

.color-picker__seeds {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem 1rem;
  padding-top: 0.15rem;
}

.color-picker__seed-group {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem 0.45rem;
  max-width: 100%;
  min-width: 0;
}

.color-picker__micro-label {
  font-size: 0.7rem;
  font-weight: 500;
  color: var(--text-muted);
  flex-shrink: 0;
}

.color-picker__seed-list {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
  max-width: 100%;
  min-width: 0;
}

.color-picker__seed {
  width: 1.5rem;
  height: 1.5rem;
  flex-shrink: 0;
  padding: 0;
  border-radius: var(--radius-xs);
  border: 1px solid color-mix(in oklab, var(--color-text) 18%, transparent);
  cursor: pointer;
  forced-color-adjust: none;
  transition:
    transform 0.12s ease,
    box-shadow 0.12s ease;
}

@media (pointer: coarse) {
  .color-picker__seed {
    width: 2rem;
    height: 2rem;
  }
}

.color-picker__seed:hover {
  transform: scale(1.12);
}

.color-picker__seed--active {
  box-shadow:
    0 0 0 2px var(--color-background),
    0 0 0 3.5px var(--color-primary);
}

.harmony-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(7.25rem, 1fr));
  gap: 0.4rem;
}

.harmony-tile {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 2.15rem;
  padding: 0.35rem 0.6rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-control);
  background-color: var(--color-surface);
  color: var(--text-secondary);
  font-family: var(--font-sans);
  font-size: 0.78rem;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease,
    box-shadow 0.15s ease;
}

.harmony-tile:hover {
  border-color: var(--border-strong);
  color: var(--color-text);
}

.harmony-tile--active {
  background-color: var(--color-primary);
  border-color: var(--color-primary);
  color: var(--color-on-primary);
  box-shadow: var(--shadow-button);
}

.harmony-tile--active:hover {
  border-color: var(--color-primary);
  color: var(--color-on-primary);
}

.harmony-tile__glyph {
  width: 1.05rem;
  height: 1.05rem;
  flex-shrink: 0;
}

.harmony-tile__label {
  text-transform: capitalize;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
