<script setup lang="ts">
import { computed, ref } from 'vue'
import { onClickOutside } from '@vueuse/core'
import { usePaletteStore } from '../../stores/paletteStore'
import AppChipButton from '../controls/AppChipButton.vue'

const POPOVER_ID_UNSAFE_CHARACTERS = /[^a-z0-9]+/g
const POPOVER_MIN_SPACE_PX = 200

const store = usePaletteStore()
const openCheckLabel = ref<string | null>(null)
const alignEnd = ref(false)
const listRef = ref<HTMLElement | null>(null)

function toPopoverId(label: string): string {
  return `contrast-popover-${label.toLowerCase().replace(POPOVER_ID_UNSAFE_CHARACTERS, '-')}`
}

function toggleCheck(label: string, event: Event) {
  if (openCheckLabel.value === label) {
    openCheckLabel.value = null
    return
  }

  const trigger = event.currentTarget as HTMLElement | null
  const container = listRef.value

  if (trigger && container) {
    const triggerRect = trigger.getBoundingClientRect()
    const containerRect = container.getBoundingClientRect()
    alignEnd.value = containerRect.right - triggerRect.left < POPOVER_MIN_SPACE_PX
  } else {
    alignEnd.value = false
  }

  openCheckLabel.value = label
}

function closePopover() {
  openCheckLabel.value = null
}

onClickOutside(listRef, closePopover)

const checks = computed(() => store.contrastChecks)

const roleCheckLabels = computed(() =>
  store.contrastChecks
    .filter((check) => check.isRoleCheck)
    .map((check) => check.label)
    .join(', '),
)
</script>

<template>
  <div class="contrast-report">
    <ul ref="listRef" class="contrast-report__list">
      <li v-for="check in checks" :key="check.label" class="contrast-check">
        <AppChipButton
          class="contrast-check__trigger"
          :aria-expanded="openCheckLabel === check.label"
          :aria-controls="openCheckLabel === check.label ? toPopoverId(check.label) : undefined"
          @click="toggleCheck(check.label, $event)"
          @keydown.esc="closePopover"
        >
          <span
            class="contrast-check__sample"
            :style="{ backgroundColor: check.background, color: check.foreground }"
            aria-hidden="true"
          >
            Aa
          </span>
          <span class="contrast-check__label">{{ check.label }}</span>
          <span class="contrast-check__ratio">{{ check.ratio.toFixed(1) }}:1</span>
          <span
            class="contrast-check__level"
            :class="`contrast-check__level--${check.level === 'Fail' ? 'fail' : 'pass'}`"
          >
            {{ check.level }}
          </span>
        </AppChipButton>

        <div
          v-if="openCheckLabel === check.label"
          :id="toPopoverId(check.label)"
          class="contrast-check__popover"
          :class="{ 'contrast-check__popover--align-end': alignEnd }"
        >
          <div class="contrast-check__color-row">
            <span class="contrast-check__swatch" :style="{ backgroundColor: check.foreground }" />
            <span class="contrast-check__color-role">Text</span>
            <span class="contrast-check__color-hex">{{ check.foreground }}</span>
          </div>
          <div class="contrast-check__color-row">
            <span class="contrast-check__swatch" :style="{ backgroundColor: check.background }" />
            <span class="contrast-check__color-role">Background</span>
            <span class="contrast-check__color-hex">{{ check.background }}</span>
          </div>
        </div>
      </li>
    </ul>

    <details class="contrast-methodology">
      <summary class="contrast-methodology__summary">How is this calculated?</summary>

      <div class="contrast-methodology__body">
        <p>
          <strong>Standard:</strong> WCAG 2.x Success Criterion 1.4.3 (Contrast Minimum, Level AA)
          and 1.4.6 (Contrast Enhanced, Level AAA). The formula and the 4.5:1 / 7:1 thresholds for
          normal text are consistent across WCAG 2.0, 2.1, and 2.2.
        </p>

        <p>
          <strong>What's compared:</strong> {{ roleCheckLabels }}. Each role's fill color is tested
          against its derived <code>on-&lt;role&gt;</code> text color (whichever of black or white
          yields higher contrast), plus body text on page background and on card surfaces.
        </p>

        <p>
          <strong>Why normal-text thresholds</strong> (4.5:1 / 7:1) instead of large-text ones (3:1
          / 4.5:1): WCAG defines large text as 18pt regular or 14pt bold (approx. 24px / 18.7px in
          CSS pixels). Button, badge, and alert labels render below that cutoff, so normal-text
          thresholds apply.
        </p>

        <p>
          <strong>Formula:</strong> relative luminance
          <code>L = 0.2126R + 0.7152G + 0.0722B</code> on gamma-decoded sRGB channels, then contrast
          ratio <code>(L&#8321; + 0.05) / (L&#8322; + 0.05)</code> (lighter over darker). This
          shares the exact same sRGB decode path (threshold 0.04045) used for HEX&harr;OKLCH
          conversion.
        </p>
      </div>
    </details>
  </div>
</template>

<style scoped>
.contrast-report {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.contrast-report__list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.contrast-check {
  position: relative;
}

.contrast-check__trigger {
  padding: 0.3rem 0.55rem 0.3rem 0.35rem;
}

.contrast-check__trigger[aria-expanded='true'] {
  border-color: var(--border-strong);
  background-color: var(--surface-hover);
}

.contrast-check__sample {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.35rem;
  height: 1.35rem;
  border-radius: var(--radius-xs);
  border: 1px solid color-mix(in oklch, var(--color-text) 14%, transparent);
  font-family: var(--font-sans);
  font-size: 0.65rem;
  font-weight: 700;
  line-height: 1;
  flex-shrink: 0;
}

.contrast-check__label {
  font-family: var(--font-sans);
  font-size: 0.78rem;
  font-weight: 500;
  color: var(--color-text);
}

.contrast-check__ratio {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-variant-numeric: tabular-nums;
  color: var(--text-muted);
}

.contrast-check__level {
  padding: 0.14rem 0.42rem;
  border-radius: var(--radius-pill);
  font-family: var(--font-mono);
  font-size: 0.65rem;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.contrast-check__level--pass {
  background-color: color-mix(
    in oklch,
    var(--color-success) var(--status-bg-weight),
    var(--color-surface)
  );
  border: 1px solid
    color-mix(in oklch, var(--color-success) var(--status-border-weight), transparent);
  color: color-mix(in oklch, var(--color-success) var(--status-text-weight), var(--color-text));
}

.contrast-check__level--fail {
  background-color: color-mix(
    in oklch,
    var(--color-error) var(--status-bg-weight),
    var(--color-surface)
  );
  border: 1px solid color-mix(in oklch, var(--color-error) var(--status-border-weight), transparent);
  color: color-mix(in oklch, var(--color-error) var(--status-text-weight), var(--color-text));
}

.contrast-check__popover {
  position: absolute;
  top: calc(100% + 0.4rem);
  left: 0;
  z-index: 20;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  min-width: 11.5rem;
  max-width: calc(100vw - 2rem);
  padding: 0.65rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-default);
  background-color: var(--color-surface);
  box-shadow: var(--shadow-popover);
}

.contrast-check__popover--align-end {
  left: auto;
  right: 0;
}

.contrast-check__color-row {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: 0.1rem 0.55rem;
}

.contrast-check__swatch {
  grid-row: span 2;
  width: 1.65rem;
  height: 1.65rem;
  border-radius: var(--radius-xs);
  border: 1px solid var(--border-default);
}

.contrast-check__color-role {
  font-family: var(--font-sans);
  font-size: 0.68rem;
  font-weight: 500;
  color: var(--text-muted);
}

.contrast-check__color-hex {
  font-family: var(--font-mono);
  font-size: 0.78rem;
  font-variant-numeric: tabular-nums;
  color: var(--color-text);
}

.contrast-methodology {
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  background-color: var(--color-surface);
}

.contrast-methodology__summary {
  padding: 0.6rem 0.85rem;
  font-family: var(--font-sans);
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--color-text);
  cursor: pointer;
  user-select: none;
}

.contrast-methodology__summary:hover {
  color: var(--color-primary);
}

.contrast-methodology__body {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  padding: 0 0.85rem 0.85rem;
  font-size: 0.8rem;
  line-height: 1.55;
  color: var(--text-secondary);
}

.contrast-methodology__body p {
  margin: 0;
}

.contrast-methodology__body strong {
  color: var(--color-text);
}

.contrast-methodology__body code {
  padding: 0.08rem 0.32rem;
  border-radius: var(--radius-xs);
  background-color: var(--surface-subtle);
  border: 1px solid var(--border-subtle);
  font-family: var(--font-mono);
  font-size: 0.74rem;
  color: var(--color-text);
}
</style>
