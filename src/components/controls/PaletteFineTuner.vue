<script setup lang="ts">
import { computed, nextTick } from 'vue'
import { RotateCcw } from '@lucide/vue'
import { usePaletteStore } from '../../stores/paletteStore'
import {
  buildChromaGradient,
  buildHueGradient,
  buildLightnessGradient,
  isAdjusted,
  NO_ADJUSTMENT,
  type OklchAdjustment,
} from '../../composables/useColorFineTuning'
import { roundHue } from '../../composables/useColorMath'
import { formatRoleLabel, getPaletteRoleNames } from '../../composables/useSemanticPalette'
import AppChipButton from './AppChipButton.vue'

const store = usePaletteStore()

const MIN_LIGHTNESS = 0
const MAX_LIGHTNESS = 1
const LIGHTNESS_STEP = 0.01

const MIN_CHROMA = 0
const MAX_CHROMA = 0.4
const CHROMA_STEP = 0.01

const MIN_HUE = 0
const MAX_HUE = 359
const HUE_STEP = 1

const FULL_HUE_CIRCLE = 360

interface Specimen {
  index: number
  number: string
  roleLabel: string
  hex: string
  l: number
  c: number
  h: number
  adjusted: boolean
  lightnessTrack: string
  chromaTrack: string
  hueTrack: string
}

const specimens = computed<Specimen[]>(() => {
  const roleNames = getPaletteRoleNames(store.harmonyType, store.paletteOklch.length)

  return store.paletteOklch.map((base, index) => {
    const adjustment = store.fineTuneAdjustments[index] ?? NO_ADJUSTMENT
    const l = Math.min(MAX_LIGHTNESS, Math.max(MIN_LIGHTNESS, base.l + adjustment.l))
    const c = Math.min(MAX_CHROMA, Math.max(MIN_CHROMA, base.c + adjustment.c))
    const h = (((base.h + adjustment.h) % FULL_HUE_CIRCLE) + FULL_HUE_CIRCLE) % FULL_HUE_CIRCLE
    const role = roleNames[index] ?? `color-${index + 1}`

    return {
      index,
      number: String(index + 1).padStart(2, '0'),
      roleLabel: formatRoleLabel(role),
      hex: store.palette[index] ?? '',
      l,
      c,
      h,
      adjusted: isAdjusted(adjustment),
      lightnessTrack: buildLightnessGradient(c, h),
      chromaTrack: buildChromaGradient(l, h),
      hueTrack: buildHueGradient(l, c),
    }
  })
})

function onSliderInput(specimen: Specimen, axis: keyof OklchAdjustment, event: Event) {
  const base = store.paletteOklch[specimen.index]
  if (!base) return

  const current = store.fineTuneAdjustments[specimen.index] ?? NO_ADJUSTMENT
  const targetValue = Number((event.target as HTMLInputElement).value)

  store.setFineTuneAdjustment(specimen.index, { ...current, [axis]: targetValue - base[axis] })
}

async function onResetRole(index: number) {
  store.resetFineTuneAdjustment(index)
  await nextTick()
  document.getElementById(`fine-tune-${index}-l`)?.focus()
}
</script>

<template>
  <ul class="fine-tuner" role="list">
    <li v-for="specimen in specimens" :key="specimen.index" class="fine-tuner__row">
      <fieldset class="fine-tuner__fieldset">
        <legend class="visually-hidden">{{ specimen.roleLabel }} OKLCH adjustments</legend>

        <div class="fine-tuner__header">
          <span
            class="fine-tuner__swatch"
            :style="{ backgroundColor: specimen.hex }"
            aria-hidden="true"
          />
          <span class="fine-tuner__role">{{ specimen.roleLabel }}</span>
          <span class="fine-tuner__hex">{{ specimen.hex }}</span>
          <AppChipButton
            v-if="specimen.adjusted"
            variant="ghost"
            class="fine-tuner__reset"
            :aria-label="`Reset ${specimen.roleLabel}`"
            @click="onResetRole(specimen.index)"
          >
            <RotateCcw class="fine-tuner__reset-icon" aria-hidden="true" />
            Reset
          </AppChipButton>
        </div>

        <div class="fine-tuner__sliders">
          <div class="fine-tuner__slider">
            <label :for="`fine-tune-${specimen.index}-l`" class="fine-tuner__slider-meta">
              <span class="fine-tuner__slider-name">Lightness</span>
              <span class="fine-tuner__slider-value">{{ specimen.l.toFixed(2) }}</span>
            </label>
            <input
              :id="`fine-tune-${specimen.index}-l`"
              type="range"
              class="fine-tuner__range"
              :aria-label="`${specimen.roleLabel} Lightness`"
              :aria-valuetext="`${Math.round(specimen.l * 100)}% lightness`"
              :min="MIN_LIGHTNESS"
              :max="MAX_LIGHTNESS"
              :step="LIGHTNESS_STEP"
              :value="specimen.l"
              :style="{
                '--slider-track': specimen.lightnessTrack,
                '--slider-thumb': specimen.hex,
              }"
              @input="onSliderInput(specimen, 'l', $event)"
            />
          </div>

          <div class="fine-tuner__slider">
            <label :for="`fine-tune-${specimen.index}-c`" class="fine-tuner__slider-meta">
              <span class="fine-tuner__slider-name">Chroma</span>
              <span class="fine-tuner__slider-value">{{ specimen.c.toFixed(2) }}</span>
            </label>
            <input
              :id="`fine-tune-${specimen.index}-c`"
              type="range"
              class="fine-tuner__range"
              :aria-label="`${specimen.roleLabel} Chroma`"
              :aria-valuetext="`${specimen.c.toFixed(2)} chroma`"
              :min="MIN_CHROMA"
              :max="MAX_CHROMA"
              :step="CHROMA_STEP"
              :value="specimen.c"
              :style="{
                '--slider-track': specimen.chromaTrack,
                '--slider-thumb': specimen.hex,
              }"
              @input="onSliderInput(specimen, 'c', $event)"
            />
          </div>

          <div class="fine-tuner__slider">
            <label :for="`fine-tune-${specimen.index}-h`" class="fine-tuner__slider-meta">
              <span class="fine-tuner__slider-name">Hue</span>
              <span class="fine-tuner__slider-value">{{ roundHue(specimen.h) }}&deg;</span>
            </label>
            <input
              :id="`fine-tune-${specimen.index}-h`"
              type="range"
              class="fine-tuner__range"
              :aria-label="`${specimen.roleLabel} Hue`"
              :aria-valuetext="`${roundHue(specimen.h)} degrees`"
              :min="MIN_HUE"
              :max="MAX_HUE"
              :step="HUE_STEP"
              :value="roundHue(specimen.h)"
              :style="{
                '--slider-track': specimen.hueTrack,
                '--slider-thumb': specimen.hex,
              }"
              @input="onSliderInput(specimen, 'h', $event)"
            />
          </div>
        </div>
      </fieldset>
    </li>
  </ul>
</template>

<style scoped>
.fine-tuner {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.fine-tuner__row {
  padding: 0.75rem 0.85rem;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  background-color: var(--color-surface);
  box-shadow: var(--shadow-card);
}

.fine-tuner__fieldset {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  margin: 0;
  padding: 0;
  border: none;
  min-width: 0;
}

.fine-tuner__header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 1.75rem;
}

.fine-tuner__swatch {
  width: 1.15rem;
  height: 1.15rem;
  flex-shrink: 0;
  border-radius: var(--radius-xs);
  border: 1px solid var(--border-default);
  forced-color-adjust: none;
}

.fine-tuner__role {
  font-family: var(--font-sans);
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-text);
}

.fine-tuner__hex {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-variant-numeric: tabular-nums;
  color: var(--text-muted);
}

.fine-tuner__reset {
  margin-left: auto;
}

.fine-tuner__reset-icon {
  width: 0.75rem;
  height: 0.75rem;
  flex-shrink: 0;
}

.fine-tuner__sliders {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr));
  gap: 0.65rem 0.9rem;
}

.fine-tuner__slider {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.fine-tuner__slider-meta {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.35rem;
}

.fine-tuner__slider-name {
  font-family: var(--font-sans);
  font-size: 0.72rem;
  font-weight: 500;
  color: var(--text-secondary);
}

.fine-tuner__slider-value {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-variant-numeric: tabular-nums;
  color: var(--color-text);
}

.fine-tuner__range {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 1.5rem;
  margin: 0;
  background: transparent;
  cursor: pointer;
  forced-color-adjust: none;
}

.fine-tuner__range::-webkit-slider-runnable-track {
  height: 0.5rem;
  border-radius: var(--radius-pill);
  background: var(--slider-track);
  border: 1px solid color-mix(in oklch, var(--color-text) 14%, transparent);
}

.fine-tuner__range::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 0.95rem;
  height: 0.95rem;
  margin-top: -0.26rem;
  border-radius: var(--radius-pill);
  background-color: var(--slider-thumb);
  border: 2px solid #ffffff;
  box-shadow:
    0 0 0 1px rgb(0 0 0 / 0.28),
    0 1px 3px rgb(0 0 0 / 0.3);
  cursor: grab;
  transition: transform 0.1s ease;
}

.fine-tuner__range::-webkit-slider-thumb:active {
  cursor: grabbing;
  transform: scale(1.12);
}

.fine-tuner__range::-moz-range-thumb {
  width: 0.95rem;
  height: 0.95rem;
  border-radius: var(--radius-pill);
  background-color: var(--slider-thumb);
  border: 2px solid #ffffff;
  box-shadow:
    0 0 0 1px rgb(0 0 0 / 0.28),
    0 1px 3px rgb(0 0 0 / 0.3);
  cursor: grab;
}

.fine-tuner__range::-moz-range-track {
  height: 0.5rem;
  border-radius: var(--radius-pill);
  background: var(--slider-track);
  border: 1px solid color-mix(in oklab, var(--color-text) 14%, transparent);
}

@media (pointer: coarse) {
  .fine-tuner__range {
    height: 2.25rem;
  }

  .fine-tuner__range::-webkit-slider-thumb {
    width: 1.35rem;
    height: 1.35rem;
    margin-top: -0.45rem;
  }

  .fine-tuner__range::-moz-range-thumb {
    width: 1.35rem;
    height: 1.35rem;
  }
}
</style>
