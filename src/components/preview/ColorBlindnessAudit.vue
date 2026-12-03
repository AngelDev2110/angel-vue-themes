<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import {
  CircleCheck,
  Eye,
  Info,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  TriangleAlert,
  Undo2,
} from '@lucide/vue'
import { usePaletteStore } from '../../stores/paletteStore'
import {
  ACHROMATOPSIA_CONFLICT_THRESHOLD,
  CVD_CONFLICT_THRESHOLD,
  describeContrastRegression,
  type CvdType,
  type CvdTypeAudit,
} from '../../composables/useColorBlindness'
import AppChipButton from '../controls/AppChipButton.vue'

const emit = defineEmits<{ 'open-tune': [] }>()

const store = usePaletteStore()
const summaryRef = ref<HTMLElement | null>(null)
const autoFixButtonRef = ref<HTMLButtonElement | null>(null)
const undoButtonRef = ref<InstanceType<typeof AppChipButton> | null>(null)
const statusAnnouncement = ref('')

function focusEl(target: HTMLElement | null | undefined) {
  target?.focus()
}

async function onAutoFix() {
  store.autoFixForColorBlindness()
  statusAnnouncement.value =
    store.totalCvdIssueCount === 0
      ? 'Applied color-blind-safe adjustments. 0 color-vision issues remaining.'
      : `Applied color-blind adjustments. ${store.totalCvdIssueCount} issues remaining.`
  await nextTick()
  focusEl((undoButtonRef.value?.$el as HTMLElement | undefined) ?? summaryRef.value)
}

async function onUndoFix() {
  store.undoCvdAutoFix()
  statusAnnouncement.value = 'Reverted color-blind auto-fix.'
  await nextTick()
  focusEl(autoFixButtonRef.value ?? summaryRef.value)
}

async function onResetVision() {
  store.resetVisionSimulation()
  statusAnnouncement.value = 'Returned to normal vision.'
  await nextTick()
  focusEl(
    autoFixButtonRef.value ??
      (undoButtonRef.value?.$el as HTMLElement | undefined) ??
      summaryRef.value,
  )
}

const summary = computed(() => {
  const audits = store.cvdAudits
  const brandConflicts = audits.reduce((sum, audit) => sum + audit.brandConflicts.length, 0)
  const statusConflicts = audits.reduce((sum, audit) => sum + audit.statusConflicts.length, 0)
  const contrastRegressions = audits.reduce(
    (sum, audit) => sum + audit.contrastRegressions.length,
    0,
  )
  const totalIssues = store.totalCvdIssueCount

  return {
    brandConflicts,
    statusConflicts,
    contrastRegressions,
    totalIssues,
    isSafe: totalIssues === 0,
  }
})

const autoFixHint = computed(() => {
  const statusLabels = new Set(
    store.cvdAudits[0]?.statusSwatches.map((swatch) => swatch.label) ?? [],
  )
  const brandLabels = new Set(store.cvdAudits[0]?.brandSwatches.map((swatch) => swatch.label) ?? [])
  const hasStatusFix = store.cvdAudits.some(
    (audit) =>
      audit.statusConflicts.length > 0 ||
      audit.contrastRegressions.some((check) => statusLabels.has(check.label)),
  )
  const hasBrandFix = store.cvdAudits.some(
    (audit) =>
      audit.brandConflicts.length > 0 ||
      audit.contrastRegressions.some((check) => brandLabels.has(check.label)),
  )

  const parts: string[] = []
  if (hasStatusFix) {
    parts.push('switches status hues to CVD-safe')
  }
  if (hasBrandFix) {
    parts.push('fine-tunes brand lightness & hue separation')
  }

  return parts.length > 0
    ? `Auto-fix ${parts.join(' and ')} across all 4 modes (reversible with Undo).`
    : 'All brand and status roles pass Protanopia, Deuteranopia, Tritanopia, and Achromatopsia.'
})

function isPreviewing(type: CvdType): boolean {
  return store.visionSimulation === type
}

function togglePreview(type: CvdType) {
  if (store.visionSimulation === type) {
    store.resetVisionSimulation()
    return
  }

  store.setVisionSimulation(type)
}

function getConflictingKeys(audit: CvdTypeAudit, group: 'brand' | 'status'): Set<string> {
  const groupConflicts = group === 'brand' ? audit.brandConflicts : audit.statusConflicts
  const keys = new Set<string>()

  for (const conflict of groupConflicts) {
    keys.add(conflict.roleA.key)
    keys.add(conflict.roleB.key)
  }

  return keys
}

function formatCount(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`
}
</script>

<template>
  <div class="cvd-audit">
    <p class="visually-hidden" role="status">{{ statusAnnouncement }}</p>
    <div
      ref="summaryRef"
      tabindex="-1"
      class="cvd-summary"
      :class="summary.isSafe ? 'cvd-summary--safe' : 'cvd-summary--warn'"
    >
      <div class="cvd-summary__main">
        <component
          :is="summary.isSafe ? CircleCheck : TriangleAlert"
          class="cvd-summary__icon"
          aria-hidden="true"
        />
        <div class="cvd-summary__copy">
          <p class="cvd-summary__title">
            {{
              summary.isSafe
                ? '0 color-vision issues — distinguishable across all 4 modes'
                : `${formatCount(summary.totalIssues, 'color-vision issue', 'color-vision issues')} across all 4 vision modes`
            }}
          </p>
          <p class="cvd-summary__meta">
            <span>{{ formatCount(summary.brandConflicts, 'brand conflict', 'brand conflicts') }}</span>
            <span aria-hidden="true">&middot;</span>
            <span>{{ formatCount(summary.statusConflicts, 'status conflict', 'status conflicts') }}</span>
            <span aria-hidden="true">&middot;</span>
            <span>{{ formatCount(summary.contrastRegressions, 'WCAG drop', 'WCAG drops') }}</span>
          </p>
          <p class="cvd-summary__hint">{{ autoFixHint }}</p>
        </div>
      </div>

      <div class="cvd-summary__actions">
        <button
          v-if="!summary.isSafe"
          ref="autoFixButtonRef"
          type="button"
          class="cvd-summary__autofix"
          @click="onAutoFix"
        >
          <Sparkles class="cvd-summary__action-icon" aria-hidden="true" />
          Auto-fix theme
        </button>

        <AppChipButton
          v-if="store.canUndoCvdFix"
          ref="undoButtonRef"
          variant="surface"
          @click="onUndoFix"
        >
          <Undo2 class="cvd-summary__action-icon" aria-hidden="true" />
          Undo fix
        </AppChipButton>

        <AppChipButton
          v-if="store.visionSimulation !== 'normal'"
          variant="surface"
          @click="onResetVision"
        >
          <RotateCcw class="cvd-summary__action-icon" aria-hidden="true" />
          Normal vision
        </AppChipButton>
      </div>
    </div>

    <ul class="cvd-list" role="list">
      <li
        v-for="audit in store.cvdAudits"
        :key="audit.type"
        class="cvd-card"
        :class="{ 'cvd-card--active': isPreviewing(audit.type) }"
      >
        <div class="cvd-card__header">
          <div class="cvd-card__heading">
            <div class="cvd-card__title-row">
              <h3 class="cvd-card__title">{{ audit.metadata.label }}</h3>
              <span class="cvd-card__tag">{{ audit.metadata.shortLabel }}</span>
              <span class="cvd-card__prevalence">{{ audit.metadata.prevalence }}</span>
            </div>
            <p class="cvd-card__description">{{ audit.metadata.description }}</p>
          </div>

          <AppChipButton
            :variant="isPreviewing(audit.type) ? 'background' : 'surface'"
            class="cvd-card__preview-btn"
            :class="{ 'cvd-card__preview-btn--active': isPreviewing(audit.type) }"
            :aria-pressed="isPreviewing(audit.type)"
            @click="togglePreview(audit.type)"
          >
            <Eye class="cvd-card__btn-icon" aria-hidden="true" />
            <span>{{ isPreviewing(audit.type) ? 'Previewing' : 'Preview' }}</span>
            <span class="visually-hidden"> {{ audit.metadata.label }}</span>
          </AppChipButton>
        </div>

        <div class="cvd-card__badges">
          <span
            class="cvd-pill"
            :class="audit.isDistinguishable ? 'cvd-pill--pass' : 'cvd-pill--warn'"
          >
            <component
              :is="audit.isDistinguishable ? CircleCheck : TriangleAlert"
              class="cvd-pill__icon"
              aria-hidden="true"
            />
            {{
              audit.isDistinguishable
                ? `All pairs distinguishable (ΔE₀₀ ≥ ${audit.threshold})`
                : formatCount(audit.conflicts.length, 'color conflict', 'color conflicts')
            }}
          </span>

          <span v-if="audit.contrastRegressions.length > 0" class="cvd-pill cvd-pill--fail">
            <TriangleAlert class="cvd-pill__icon" aria-hidden="true" />
            {{ formatCount(audit.contrastRegressions.length, 'WCAG AA drop', 'WCAG AA drops') }}
          </span>

          <span v-if="!audit.metadata.isDichromacy" class="cvd-pill cvd-pill--neutral">
            Grayscale luminance check (min &Delta;E&#8320;&#8320; {{ audit.threshold }})
          </span>
        </div>

        <div class="cvd-card__strips">
          <div class="cvd-strip">
            <span class="cvd-strip__label">Brand</span>
            <ul class="cvd-strip__swatches" role="list">
              <li
                v-for="swatch in audit.brandSwatches"
                :key="swatch.key"
                class="cvd-swatch"
                :class="{
                  'cvd-swatch--conflict': getConflictingKeys(audit, 'brand').has(swatch.key),
                }"
              >
                <span
                  class="cvd-swatch__chip"
                  :style="{ backgroundColor: swatch.simulatedHex }"
                  aria-hidden="true"
                >
                  <span class="cvd-swatch__orig" :style="{ backgroundColor: swatch.hex }" />
                </span>
                <span class="cvd-swatch__name">{{ swatch.label }}</span>
                <TriangleAlert
                  v-if="getConflictingKeys(audit, 'brand').has(swatch.key)"
                  class="cvd-swatch__warn"
                  aria-hidden="true"
                />
              </li>
            </ul>
          </div>

          <div class="cvd-strip">
            <span class="cvd-strip__label">Status</span>
            <ul class="cvd-strip__swatches" role="list">
              <li
                v-for="swatch in audit.statusSwatches"
                :key="swatch.key"
                class="cvd-swatch"
                :class="{
                  'cvd-swatch--conflict': getConflictingKeys(audit, 'status').has(swatch.key),
                }"
              >
                <span
                  class="cvd-swatch__chip"
                  :style="{ backgroundColor: swatch.simulatedHex }"
                  aria-hidden="true"
                >
                  <span class="cvd-swatch__orig" :style="{ backgroundColor: swatch.hex }" />
                </span>
                <span class="cvd-swatch__name">{{ swatch.label }}</span>
                <TriangleAlert
                  v-if="getConflictingKeys(audit, 'status').has(swatch.key)"
                  class="cvd-swatch__warn"
                  aria-hidden="true"
                />
              </li>
            </ul>
          </div>
        </div>

        <div v-if="audit.conflicts.length > 0" class="cvd-card__section">
          <div class="cvd-card__section-bar">
            <span class="cvd-card__section-label">Why these pairs collide</span>
            <AppChipButton
              v-if="audit.brandConflicts.length > 0"
              variant="ghost"
              class="cvd-card__tune-btn"
              @click="emit('open-tune')"
            >
              <SlidersHorizontal class="cvd-card__btn-icon" aria-hidden="true" />
              Adjust in Tune
            </AppChipButton>
          </div>

          <ul class="cvd-conflict-list" role="list">
            <li
              v-for="conflict in audit.conflicts"
              :key="`${conflict.group}-${conflict.roleA.key}-${conflict.roleB.key}`"
              class="cvd-conflict"
            >
              <div class="cvd-conflict__head">
                <span class="cvd-conflict__dots" aria-hidden="true">
                  <span
                    class="cvd-conflict__dot"
                    :style="{ backgroundColor: conflict.roleA.simulatedHex }"
                  />
                  <span
                    class="cvd-conflict__dot"
                    :style="{ backgroundColor: conflict.roleB.simulatedHex }"
                  />
                </span>
                <span class="cvd-conflict__pair">
                  {{ conflict.roleA.label }} &amp; {{ conflict.roleB.label }}
                </span>
                <span
                  class="cvd-conflict__severity"
                  :class="`cvd-conflict__severity--${conflict.severity}`"
                >
                  {{ conflict.severityLabel }}
                </span>
                <span class="cvd-conflict__group">{{ conflict.group }}</span>
                <span class="cvd-conflict__delta">
                  &Delta;E&#8320;&#8320; {{ conflict.distance.toFixed(1) }} / {{ conflict.threshold }}
                </span>
              </div>
              <p class="cvd-conflict__explain">{{ conflict.explanation }}</p>
            </li>
          </ul>
        </div>

        <div v-if="audit.contrastRegressions.length > 0" class="cvd-card__section">
          <span class="cvd-card__section-label">WCAG AA contrast drops</span>
          <ul class="cvd-regression-list" role="list">
            <li
              v-for="check in audit.contrastRegressions"
              :key="check.label"
              class="cvd-regression"
            >
              <div class="cvd-regression__head">
                <span
                  class="cvd-regression__sample"
                  :style="{
                    backgroundColor: check.simulatedBackground,
                    color: check.simulatedForeground,
                  }"
                  aria-hidden="true"
                >
                  Aa
                </span>
                <span class="cvd-regression__label">{{ check.label }} text loses AA contrast</span>
                <span class="cvd-regression__ratio">
                  {{ check.normalRatio.toFixed(1) }}:1 &rarr; {{ check.ratio.toFixed(1) }}:1
                </span>
                <span class="cvd-regression__badge">Fail</span>
              </div>
              <p class="cvd-regression__explain">
                {{ describeContrastRegression(check, audit.type) }}
              </p>
            </li>
          </ul>
        </div>

        <div v-if="audit.crossGroupOverlaps.length > 0" class="cvd-card__section">
          <span class="cvd-card__section-label cvd-card__section-label--info">
            <Info class="cvd-card__info-icon" aria-hidden="true" />
            Brand &harr; Status overlaps (advisory)
          </span>
          <ul class="cvd-overlap-list" role="list">
            <li
              v-for="overlap in audit.crossGroupOverlaps"
              :key="`${overlap.roleA.key}-${overlap.roleB.key}`"
              class="cvd-overlap"
            >
              <span class="cvd-conflict__dots" aria-hidden="true">
                <span
                  class="cvd-conflict__dot"
                  :style="{ backgroundColor: overlap.roleA.simulatedHex }"
                />
                <span
                  class="cvd-conflict__dot"
                  :style="{ backgroundColor: overlap.roleB.simulatedHex }"
                />
              </span>
              <span class="cvd-overlap__pair">
                {{ overlap.roleA.label }} &harr; {{ overlap.roleB.label }}
              </span>
              <span class="cvd-overlap__delta">
                &Delta;E&#8320;&#8320; {{ overlap.distance.toFixed(1) }}
              </span>
            </li>
          </ul>
        </div>
      </li>
    </ul>

    <details class="cvd-methodology">
      <summary class="cvd-methodology__summary">How is this calculated?</summary>

      <div class="cvd-methodology__body">
        <p>
          <strong>Tab badge count:</strong> The number on the <code>Vision</code> tab is the exact
          sum of brand conflicts + status conflicts + WCAG AA contrast drops across all four modes
          (<strong>Protanopia, Deuteranopia, Tritanopia, and Achromatopsia</strong>). Brand &harr;
          Status overlaps are shown separately as advisory notes so intentional matches (like a
          blue primary and Info) do not inflate error counts.
        </p>

        <p>
          <strong>Physiological simulation:</strong> All transforms run on gamma-decoded
          <strong>linear sRGB</strong> (sharing the exact decode/encode path in
          <code>useColorMath</code>). Protanopia and Deuteranopia use
          <strong>Viénot, Brettel &amp; Mollon (1999)</strong>; Tritanopia uses the
          <strong>Brettel, Viénot &amp; Mollon (1997)</strong> two-half-plane projection (485&nbsp;nm
          and 660&nbsp;nm anchors); Achromatopsia uses Rec.709 linear luminance
          (<code>0.2126R + 0.7152G + 0.0722B</code>).
        </p>

        <p>
          <strong>Perceptual distance (CIEDE2000):</strong> Simulated pairs are scored with the
          standard <strong>CIE &Delta;E<sub>00</sub></strong> formula. Pairs below
          <code>{{ CVD_CONFLICT_THRESHOLD }}</code> in dichromacy (or
          <code>{{ ACHROMATOPSIA_CONFLICT_THRESHOLD }}</code> on the 1D Achromatopsia grayscale)
          are flagged as conflicts — strict enough for separated buttons, badges, and alerts rather
          than touching laboratory swatches (JND &approx; 2.3).
        </p>

        <p>
          <strong>Auto-fix theme:</strong> Switches Status hues to <code>CVD-safe</code> (stepped
          OKLCH lightness and separated hues achieving &Delta;E<sub>00</sub> &ge; 18.9 in
          dichromacies and &ge; 10.8 in Achromatopsia with WCAG AA &ge; 4.9:1) and applies minimal
          gamut-safe OKLCH deltas in <code>Tune</code> targeting &Delta;E<sub>00</sub> &ge; 20 in
          dichromacies and &ge; 12 in grayscale. Every fix is reversible via
          <strong>Undo fix</strong>.
        </p>
      </div>
    </details>
  </div>
</template>

<style scoped>
.cvd-audit {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.cvd-summary {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  padding: 0.8rem 0.85rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-subtle);
  background-color: var(--color-surface);
  box-shadow: var(--shadow-card);
}

.cvd-summary--safe {
  border-color: color-mix(in oklab, var(--color-success) var(--status-border-weight), transparent);
  background-color: color-mix(
    in oklab,
    var(--color-success) var(--status-bg-weight),
    var(--color-surface)
  );
}

.cvd-summary--warn {
  border-color: color-mix(in oklab, var(--color-warning) var(--status-border-weight), transparent);
  background-color: color-mix(
    in oklab,
    var(--color-warning) var(--status-bg-weight),
    var(--color-surface)
  );
}

.cvd-summary__main {
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  min-width: 0;
}

.cvd-summary__icon {
  width: 1rem;
  height: 1rem;
  flex-shrink: 0;
  margin-top: 0.1rem;
}

.cvd-summary--safe .cvd-summary__icon {
  color: color-mix(in oklab, var(--color-success) var(--status-text-weight), var(--color-text));
}

.cvd-summary--warn .cvd-summary__icon {
  color: color-mix(in oklab, var(--color-warning) var(--status-text-weight), var(--color-text));
}

.cvd-summary__copy {
  display: flex;
  flex-direction: column;
  gap: 0.18rem;
  min-width: 0;
}

.cvd-summary__title {
  margin: 0;
  font-family: var(--font-sans);
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-text);
}

.cvd-summary__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.2rem 0.45rem;
  margin: 0;
  font-family: var(--font-mono);
  font-size: 0.7rem;
  font-variant-numeric: tabular-nums;
  color: var(--text-secondary);
}

.cvd-summary__hint {
  margin: 0.1rem 0 0;
  font-size: 0.74rem;
  line-height: 1.4;
  color: var(--text-secondary);
}

.cvd-summary__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
}

.cvd-summary__autofix {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 2rem;
  padding: 0.35rem 0.75rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-primary);
  background-color: var(--color-primary);
  color: var(--color-on-primary);
  font-family: var(--font-sans);
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  box-shadow: var(--shadow-button);
  transition:
    background-color 0.15s ease,
    box-shadow 0.15s ease;
}

.cvd-summary__autofix:hover {
  background-color: color-mix(in oklab, var(--color-primary) 88%, var(--color-on-primary));
  box-shadow: var(--shadow-button-hover);
}

.cvd-summary__action-icon {
  width: 0.8rem;
  height: 0.8rem;
  flex-shrink: 0;
}

.cvd-list {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.cvd-card {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  padding: 0.8rem 0.85rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-subtle);
  background-color: var(--color-surface);
  box-shadow: var(--shadow-card);
  transition: border-color 0.15s ease;
}

.cvd-card--active {
  border-color: var(--color-primary);
}

.cvd-card__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.6rem;
}

.cvd-card__heading {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 0;
}

.cvd-card__title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
}

.cvd-card__title {
  margin: 0;
  font-family: var(--font-sans);
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--color-text);
}

.cvd-card__tag {
  padding: 0.1rem 0.4rem;
  border-radius: var(--radius-xs);
  border: 1px solid var(--border-subtle);
  background-color: var(--surface-subtle);
  font-family: var(--font-mono);
  font-size: 0.66rem;
  color: var(--text-secondary);
}

.cvd-card__prevalence {
  font-family: var(--font-mono);
  font-size: 0.66rem;
  color: var(--text-muted);
}

.cvd-card__description {
  margin: 0;
  font-size: 0.75rem;
  line-height: 1.45;
  color: var(--text-secondary);
}

.cvd-card__preview-btn {
  flex-shrink: 0;
}

.cvd-card__preview-btn--active {
  border-color: var(--color-primary);
  background-color: var(--color-primary);
  color: var(--color-on-primary);
}

.cvd-card__preview-btn--active:hover {
  border-color: var(--color-primary);
  background-color: var(--color-primary);
  color: var(--color-on-primary);
}

.cvd-card__btn-icon {
  width: 0.78rem;
  height: 0.78rem;
  flex-shrink: 0;
}

.cvd-card__badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
}

.cvd-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.16rem 0.48rem;
  border-radius: var(--radius-pill);
  font-family: var(--font-mono);
  font-size: 0.66rem;
  font-weight: 600;
}

.cvd-pill__icon {
  width: 0.72rem;
  height: 0.72rem;
  flex-shrink: 0;
}

.cvd-pill--pass {
  background-color: color-mix(
    in oklab,
    var(--color-success) var(--status-bg-weight),
    var(--color-surface)
  );
  border: 1px solid
    color-mix(in oklab, var(--color-success) var(--status-border-weight), transparent);
  color: color-mix(in oklab, var(--color-success) var(--status-text-weight), var(--color-text));
}

.cvd-pill--warn {
  background-color: color-mix(
    in oklab,
    var(--color-warning) var(--status-bg-weight),
    var(--color-surface)
  );
  border: 1px solid
    color-mix(in oklab, var(--color-warning) var(--status-border-weight), transparent);
  color: color-mix(in oklab, var(--color-warning) var(--status-text-weight), var(--color-text));
}

.cvd-pill--fail {
  background-color: color-mix(
    in oklab,
    var(--color-error) var(--status-bg-weight),
    var(--color-surface)
  );
  border: 1px solid
    color-mix(in oklab, var(--color-error) var(--status-border-weight), transparent);
  color: color-mix(in oklab, var(--color-error) var(--status-text-weight), var(--color-text));
}

.cvd-pill--neutral {
  background-color: var(--surface-subtle);
  border: 1px solid var(--border-subtle);
  color: var(--text-muted);
}

.cvd-card__strips {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.cvd-strip {
  display: grid;
  grid-template-columns: 3.25rem minmax(0, 1fr);
  align-items: center;
  gap: 0.5rem;
}

.cvd-strip__label {
  font-family: var(--font-sans);
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--text-muted);
}

.cvd-strip__swatches {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.cvd-swatch {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.2rem 0.45rem 0.2rem 0.22rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-subtle);
  background-color: var(--color-background);
}

.cvd-swatch--conflict {
  border-color: color-mix(in oklab, var(--color-warning) 55%, var(--border-default));
}

.cvd-swatch__chip {
  position: relative;
  display: inline-block;
  width: 1.25rem;
  height: 1.25rem;
  border-radius: var(--radius-xs);
  border: 1px solid color-mix(in oklab, var(--color-text) 16%, transparent);
  overflow: hidden;
  flex-shrink: 0;
  forced-color-adjust: none;
}

.cvd-swatch__orig {
  position: absolute;
  inset: auto 0 0 0;
  height: 0.28rem;
  border-top: 1px solid rgb(255 255 255 / 0.35);
}

.cvd-swatch__name {
  font-family: var(--font-sans);
  font-size: 0.72rem;
  font-weight: 500;
  color: var(--color-text);
}

.cvd-swatch__warn {
  width: 0.72rem;
  height: 0.72rem;
  flex-shrink: 0;
  color: color-mix(in oklab, var(--color-warning) var(--status-text-weight), var(--color-text));
}

.cvd-card__section {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  padding-top: 0.6rem;
  border-top: 1px solid var(--border-subtle);
}

.cvd-card__section-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.cvd-card__section-label {
  font-family: var(--font-sans);
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--text-secondary);
}

.cvd-card__section-label--info {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  color: var(--text-muted);
}

.cvd-card__info-icon {
  width: 0.76rem;
  height: 0.76rem;
  flex-shrink: 0;
}

.cvd-card__tune-btn {
  min-height: 1.65rem;
  padding: 0.15rem 0.5rem;
  font-size: 0.72rem;
}

.cvd-conflict-list,
.cvd-regression-list {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.cvd-overlap-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.cvd-overlap {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.22rem 0.5rem;
  border-radius: var(--radius-sm);
  border: 1px dashed var(--border-default);
  background-color: var(--surface-subtle);
  font-size: 0.71rem;
  color: var(--text-secondary);
}

.cvd-overlap__pair {
  font-weight: 500;
  color: var(--color-text);
}

.cvd-overlap__delta {
  font-family: var(--font-mono);
  font-size: 0.66rem;
  font-variant-numeric: tabular-nums;
  color: var(--text-muted);
}

.cvd-conflict,
.cvd-regression {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  padding: 0.5rem 0.6rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-subtle);
  background-color: var(--color-background);
}

.cvd-conflict__head,
.cvd-regression__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem 0.45rem;
  font-size: 0.74rem;
}

.cvd-conflict__dots {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
}

.cvd-conflict__dot {
  width: 0.85rem;
  height: 0.85rem;
  border-radius: var(--radius-pill);
  border: 1px solid color-mix(in oklab, var(--color-text) 20%, transparent);
  forced-color-adjust: none;
}

.cvd-conflict__dot + .cvd-conflict__dot {
  margin-left: -0.22rem;
}

.cvd-conflict__pair,
.cvd-regression__label {
  font-weight: 600;
  color: var(--color-text);
}

.cvd-conflict__severity {
  padding: 0.08rem 0.4rem;
  border-radius: var(--radius-pill);
  font-family: var(--font-sans);
  font-size: 0.65rem;
  font-weight: 600;
}

.cvd-conflict__severity--severe {
  background-color: color-mix(
    in oklab,
    var(--color-error) var(--status-bg-weight),
    var(--color-surface)
  );
  color: color-mix(in oklab, var(--color-error) var(--status-text-weight), var(--color-text));
}

.cvd-conflict__severity--moderate,
.cvd-conflict__severity--borderline {
  background-color: color-mix(
    in oklab,
    var(--color-warning) var(--status-bg-weight),
    var(--color-surface)
  );
  color: color-mix(in oklab, var(--color-warning) var(--status-text-weight), var(--color-text));
}

.cvd-conflict__group {
  font-family: var(--font-mono);
  font-size: 0.63rem;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: var(--text-muted);
}

.cvd-conflict__delta,
.cvd-regression__ratio {
  margin-left: auto;
  font-family: var(--font-mono);
  font-size: 0.67rem;
  font-variant-numeric: tabular-nums;
  color: var(--text-muted);
}

.cvd-conflict__explain,
.cvd-regression__explain {
  margin: 0;
  font-size: 0.73rem;
  line-height: 1.45;
  color: var(--text-secondary);
}

.cvd-regression__sample {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.3rem;
  height: 1.3rem;
  border-radius: var(--radius-xs);
  border: 1px solid color-mix(in oklab, var(--color-text) 16%, transparent);
  font-size: 0.62rem;
  font-weight: 700;
  line-height: 1;
  flex-shrink: 0;
  forced-color-adjust: none;
}

.cvd-regression__badge {
  padding: 0.1rem 0.38rem;
  border-radius: var(--radius-pill);
  background-color: color-mix(
    in oklab,
    var(--color-error) var(--status-bg-weight),
    var(--color-surface)
  );
  border: 1px solid
    color-mix(in oklab, var(--color-error) var(--status-border-weight), transparent);
  color: color-mix(in oklab, var(--color-error) var(--status-text-weight), var(--color-text));
  font-family: var(--font-mono);
  font-size: 0.63rem;
  font-weight: 600;
}

.cvd-methodology {
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  background-color: var(--color-surface);
}

.cvd-methodology__summary {
  padding: 0.6rem 0.85rem;
  font-family: var(--font-sans);
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--color-text);
  cursor: pointer;
  user-select: none;
}

.cvd-methodology__summary:hover {
  color: var(--accent-text);
}

.cvd-methodology__body {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  padding: 0 0.85rem 0.85rem;
  font-size: 0.8rem;
  line-height: 1.55;
  color: var(--text-secondary);
}

.cvd-methodology__body p {
  margin: 0;
}

.cvd-methodology__body strong {
  color: var(--color-text);
}

.cvd-methodology__body code {
  padding: 0.08rem 0.32rem;
  border-radius: var(--radius-xs);
  background-color: var(--surface-subtle);
  border: 1px solid var(--border-subtle);
  font-family: var(--font-mono);
  font-size: 0.74rem;
  color: var(--color-text);
}

@media (max-width: 30rem) {
  .cvd-strip {
    grid-template-columns: 1fr;
    gap: 0.3rem;
  }

  .cvd-conflict__delta,
  .cvd-regression__ratio {
    margin-left: 0;
  }
}
</style>
