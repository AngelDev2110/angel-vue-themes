<script setup lang="ts">
import { computed, ref } from 'vue'
import { useClipboard } from '@vueuse/core'
import { Copy, Check } from '@lucide/vue'
import { usePaletteStore } from '../../stores/paletteStore'
import { hexToOklch, roundHue } from '../../composables/useColorMath'
import { formatRoleLabel, getPaletteRoleNames } from '../../composables/useSemanticPalette'

const store = usePaletteStore()
const copiedIndex = ref<number | null>(null)

const specimens = computed(() => {
  const roleNames = getPaletteRoleNames(store.harmonyType, store.palette.length)

  return store.palette.map((hex, index) => {
    const oklch = hexToOklch(hex)
    const role = roleNames[index] ?? `color-${index + 1}`

    return {
      index,
      number: String(index + 1).padStart(2, '0'),
      roleLabel: formatRoleLabel(role),
      hex,
      l: oklch.l.toFixed(2),
      c: oklch.c.toFixed(2),
      h: roundHue(oklch.h),
    }
  })
})

const {
  copy,
  copied,
  text: copiedText,
  isSupported: isCopySupported,
} = useClipboard({ legacy: true })

function onCopySwatch(hex: string, index: number) {
  copiedIndex.value = index
  copy(hex)
}

function isSwatchCopied(hex: string, index: number): boolean {
  return copied.value && copiedText.value === hex && copiedIndex.value === index
}
</script>

<template>
  <div>
    <p class="visually-hidden" role="status">
      {{ copied && copiedText ? `Copied ${copiedText} to clipboard` : '' }}
    </p>
    <ol class="palette-swatches" role="list">
      <li v-for="specimen in specimens" :key="specimen.number" class="specimen">
      <div class="specimen__swatch" :style="{ backgroundColor: specimen.hex }" />

      <div class="specimen__body">
        <div class="specimen__role-row">
          <span class="specimen__role">{{ specimen.roleLabel }}</span>
          <span class="specimen__index">{{ specimen.number }}</span>
        </div>

        <div class="specimen__hex-row">
          <span class="specimen__hex">{{ specimen.hex }}</span>
          <button
            v-if="isCopySupported"
            type="button"
            class="specimen__copy"
            :aria-label="
              isSwatchCopied(specimen.hex, specimen.index) ? 'Copied' : `Copy ${specimen.hex}`
            "
            @click="onCopySwatch(specimen.hex, specimen.index)"
          >
            <component
              :is="isSwatchCopied(specimen.hex, specimen.index) ? Check : Copy"
              class="specimen__copy-icon"
              aria-hidden="true"
            />
          </button>
        </div>

        <span class="specimen__oklch">
          L{{ specimen.l }} C{{ specimen.c }} H{{ specimen.h }}&deg;
        </span>
      </div>
    </li>
    </ol>
  </div>
</template>

<style scoped>
.palette-swatches {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(7.4rem, 1fr));
  list-style: none;
  margin: 0;
  padding: 0;
  gap: 0.65rem;
}

.specimen {
  display: flex;
  flex-direction: column;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-subtle);
  background-color: var(--color-surface);
  overflow: hidden;
  box-shadow: var(--shadow-card);
  transition:
    border-color 0.15s ease,
    background-color 0.2s ease;
}

.specimen:hover {
  border-color: var(--border-default);
}

.specimen__swatch {
  width: 100%;
  height: 3.75rem;
  box-shadow: inset 0 -1px 0 color-mix(in oklab, var(--color-text) 10%, transparent);
  forced-color-adjust: none;
  transition: background-color 0.15s ease;
}

.specimen__body {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: 0.55rem 0.65rem 0.6rem;
}

.specimen__role-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.25rem;
}

.specimen__role {
  font-family: var(--font-sans);
  font-size: 0.76rem;
  font-weight: 600;
  color: var(--color-text);
}

.specimen__index {
  font-family: var(--font-mono);
  font-size: 0.65rem;
  font-variant-numeric: tabular-nums;
  color: var(--text-muted);
}

.specimen__hex-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.25rem;
}

.specimen__hex {
  font-family: var(--font-mono);
  font-size: 0.78rem;
  font-variant-numeric: tabular-nums;
  color: var(--color-text);
}

.specimen__copy {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.5rem;
  min-height: 1.5rem;
  width: 1.55rem;
  height: 1.55rem;
  padding: 0;
  border: none;
  border-radius: var(--radius-xs);
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

.specimen__copy:hover {
  background-color: var(--surface-hover);
  color: var(--color-text);
}

.specimen__copy-icon {
  width: 0.78rem;
  height: 0.78rem;
  flex-shrink: 0;
}

.specimen__oklch {
  font-family: var(--font-mono);
  font-size: 0.66rem;
  font-variant-numeric: tabular-nums;
  color: var(--text-muted);
}
</style>
