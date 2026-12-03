<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { RotateCcw } from '@lucide/vue'
import { usePaletteStore } from '../../stores/paletteStore'
import { hexToOklch, roundHue } from '../../composables/useColorMath'
import { CVD_METADATA } from '../../composables/useColorBlindness'
import { buildPaletteVariables } from '../../composables/useThemeInjector'
import AppSegmentedControl from '../controls/AppSegmentedControl.vue'
import AppChipButton from '../controls/AppChipButton.vue'
import VisionSimulatorControl from '../controls/VisionSimulatorControl.vue'
import AppButton from './AppButton.vue'
import AppCard from './AppCard.vue'
import AppBadge from './AppBadge.vue'
import AppInput from './AppInput.vue'
import AppHero from './AppHero.vue'
import AppAvatar from './AppAvatar.vue'
import AppAlert from './AppAlert.vue'

type PreviewView = 'workspace' | 'editorial'

const PREVIEW_VIEW_OPTIONS: { value: PreviewView; label: string }[] = [
  { value: 'workspace', label: 'workspace' },
  { value: 'editorial', label: 'editorial' },
]

const TEAM_ACTIVITY = [
  { name: 'Angel DLT', action: 'Published OKLCH theme tokens', time: '2m ago' },
  { name: 'Maya Lin', action: 'Verified WCAG AA on status roles', time: '18m ago' },
  { name: 'Sam Park', action: 'Exported light and dark CSS variables', time: '1h ago' },
] as const

const store = usePaletteStore()
const activeView = ref<PreviewView>('workspace')
const workspaceEmail = ref('')
const editorialEmail = ref('')
const demoActionNotice = ref('')
const visionControlRef = ref<InstanceType<typeof VisionSimulatorControl> | null>(null)

function onDemoSubmit() {
  demoActionNotice.value = 'Interactive preview only — controls demonstrate the active theme.'
}

async function onResetVision() {
  store.resetVisionSimulation()
  await nextTick()
  visionControlRef.value?.focusTrigger()
}

const baseOklch = computed(() => hexToOklch(store.baseColor))
const tokenCount = computed(() => Object.keys(store.themeVariables).length)
const isSimulating = computed(() => store.visionSimulation !== 'normal')
const activeCvdMeta = computed(() =>
  store.visionSimulation === 'normal' ? null : CVD_METADATA[store.visionSimulation],
)

const simulatedCanvasStyle = computed(() =>
  isSimulating.value ? buildPaletteVariables(store.simulatedThemeVariables) : undefined,
)

const contrastSummary = computed(() => {
  const checks = store.activeContrastChecks
  const total = checks.length
  const passing = checks.filter((check) => check.level !== 'Fail').length

  return {
    passing,
    total,
    failing: total - passing,
    percent: total === 0 ? 100 : Math.round((passing / total) * 100),
  }
})

const tonalScaleEntries = computed(() =>
  Object.entries(store.semanticPalette)
    .filter(([role]) => role.startsWith('primary-'))
    .map(([role, hex]) => ({
      role,
      hex,
      simulatedHex: store.simulatedSemanticPalette[role] ?? hex,
      onColor: store.simulatedThemeVariables[`on-${role}`] ?? store.onColorPalette[`on-${role}`],
    })),
)

function onViewChange(value: string) {
  activeView.value = value as PreviewView
}
</script>

<template>
  <div class="stage-frame">
    <div class="stage-frame__bar">
      <div class="stage-frame__meta">
        <span class="stage-frame__title">Live preview</span>
        <span class="stage-frame__tag">{{ store.resolvedThemeMode }}</span>
        <span class="stage-frame__tag">{{ store.harmonyType }}</span>
      </div>

      <div class="stage-frame__controls">
        <VisionSimulatorControl ref="visionControlRef" />
        <AppSegmentedControl
          :options="PREVIEW_VIEW_OPTIONS"
          :model-value="activeView"
          aria-label="Preview view"
          @update:model-value="onViewChange"
        />
      </div>
    </div>

    <div v-if="activeCvdMeta" class="stage-frame__sim-banner" role="status">
      <div class="stage-frame__sim-copy">
        <strong class="stage-frame__sim-name">
          Simulating {{ activeCvdMeta.label }} ({{ activeCvdMeta.shortLabel }})
        </strong>
        <span class="stage-frame__sim-note">
          Preview only &middot; exported tokens keep original colors
        </span>
      </div>
      <AppChipButton variant="surface" @click="onResetVision">
        <RotateCcw class="stage-frame__sim-reset-icon" aria-hidden="true" />
        Reset
      </AppChipButton>
    </div>

    <div
      class="stage-frame__canvas"
      :class="{ 'stage-frame__canvas--simulated': isSimulating }"
      :data-vision-mode="store.visionSimulation"
      :style="simulatedCanvasStyle"
    >
      <div v-if="activeView === 'workspace'" class="preview-workspace">
        <div class="preview-header">
          <div class="preview-header__copy">
            <div class="preview-header__title-row">
              <h2 class="preview-header__title">Design System Overview</h2>
              <AppBadge variant="primary">v2.4</AppBadge>
              <AppBadge v-if="store.semanticPalette.secondary" variant="secondary">Synced</AppBadge>
              <AppBadge v-if="store.semanticPalette.tertiary" variant="tertiary"
                >Tri-accent</AppBadge
              >
            </div>
            <p class="preview-header__subtitle">
              Live component surface wired to the active OKLCH CSS variables.
            </p>
          </div>

          <div class="preview-header__actions">
            <AppButton variant="primary">Publish theme</AppButton>
            <AppButton v-if="store.semanticPalette.secondary" variant="secondary">
              Compare modes
            </AppButton>
            <AppButton v-if="store.semanticPalette.tertiary" variant="tertiary">
              Share tokens
            </AppButton>
            <AppButton variant="ghost">Audit log</AppButton>
          </div>
        </div>

        <div class="metric-grid">
          <AppCard class="metric-card">
            <span class="metric-card__label">WCAG AA coverage</span>
            <div class="metric-card__value-row">
              <span class="metric-card__value">
                {{ contrastSummary.passing }}/{{ contrastSummary.total }}
              </span>
              <span class="metric-card__delta">{{ contrastSummary.percent }}%</span>
            </div>
            <div class="metric-card__bar" aria-hidden="true">
              <span
                class="metric-card__bar-fill"
                :style="{ width: `${contrastSummary.percent}%` }"
              />
            </div>
          </AppCard>

          <AppCard class="metric-card">
            <span class="metric-card__label">Generated tokens</span>
            <div class="metric-card__value-row">
              <span class="metric-card__value">{{ tokenCount }}</span>
              <span class="metric-card__delta">CSS vars</span>
            </div>
            <div class="metric-card__strip" aria-hidden="true">
              <span
                v-for="(hex, index) in store.simulatedPalette"
                :key="index"
                class="metric-card__strip-segment"
                :style="{ backgroundColor: hex }"
              />
            </div>
          </AppCard>

          <AppCard class="metric-card">
            <span class="metric-card__label">Base OKLCH</span>
            <div class="metric-card__value-row">
              <span class="metric-card__value">H {{ roundHue(baseOklch.h) }}&deg;</span>
              <span class="metric-card__delta">
                L {{ baseOklch.l.toFixed(2) }} &middot; C {{ baseOklch.c.toFixed(2) }}
              </span>
            </div>
            <span class="metric-card__footnote">{{ store.baseColor }}</span>
          </AppCard>
        </div>

        <div class="workspace-columns">
          <AppCard class="preview-card">
            <template #title>Team access &amp; notifications</template>
            <p class="preview-card__lead">
              Test input focus rings, button hierarchy, and surface borders together.
            </p>

            <form class="invite-form" @submit.prevent="onDemoSubmit">
              <AppInput
                id="workspace-email"
                v-model="workspaceEmail"
                label="Reviewer email"
                type="email"
                autocomplete="email"
                placeholder="alex@studio.dev"
                class="invite-form__input"
              />
              <AppButton variant="primary" class="invite-form__submit" @click="onDemoSubmit">
                Send invite
              </AppButton>
            </form>

            <p v-if="demoActionNotice" class="preview-card__demo-note" role="status">
              {{ demoActionNotice }}
            </p>

            <ul class="activity-list" role="list">
              <li v-for="entry in TEAM_ACTIVITY" :key="entry.name" class="activity-item">
                <AppAvatar :name="entry.name" />
                <div class="activity-item__content">
                  <span class="activity-item__name">{{ entry.name }}</span>
                  <span class="activity-item__action">{{ entry.action }}</span>
                </div>
                <span class="activity-item__time">{{ entry.time }}</span>
              </li>
            </ul>
          </AppCard>

          <AppCard class="preview-card">
            <template #title>
              {{ tonalScaleEntries.length > 0 ? 'Monochromatic tonal ramp' : 'Active role tokens' }}
            </template>
            <p class="preview-card__lead">
              {{
                tonalScaleEntries.length > 0
                  ? 'Stepped lightness variants generated from your base hue.'
                  : 'Brand roles mapped onto interactive fills and text pairs.'
              }}
            </p>

            <ul v-if="tonalScaleEntries.length > 0" class="role-ramp" role="list">
              <li v-for="entry in tonalScaleEntries" :key="entry.role" class="role-ramp__item">
                <span
                  class="role-ramp__chip"
                  :style="{
                    backgroundColor: entry.simulatedHex,
                    color: entry.onColor,
                  }"
                >
                  --color-{{ entry.role }}
                </span>
                <span class="role-ramp__hex">{{ entry.hex }}</span>
              </li>
            </ul>

            <div v-else class="role-list">
              <div class="role-row">
                <span class="role-row__swatch role-row__swatch--primary">Aa</span>
                <div class="role-row__meta">
                  <span class="role-row__name">Primary</span>
                  <span class="role-row__token">--color-primary</span>
                </div>
                <span class="role-row__hex">{{ store.semanticPalette.primary }}</span>
              </div>

              <div v-if="store.semanticPalette.secondary" class="role-row">
                <span class="role-row__swatch role-row__swatch--secondary">Aa</span>
                <div class="role-row__meta">
                  <span class="role-row__name">Secondary</span>
                  <span class="role-row__token">--color-secondary</span>
                </div>
                <span class="role-row__hex">{{ store.semanticPalette.secondary }}</span>
              </div>

              <div v-if="store.semanticPalette.tertiary" class="role-row">
                <span class="role-row__swatch role-row__swatch--tertiary">Aa</span>
                <div class="role-row__meta">
                  <span class="role-row__name">Tertiary</span>
                  <span class="role-row__token">--color-tertiary</span>
                </div>
                <span class="role-row__hex">{{ store.semanticPalette.tertiary }}</span>
              </div>
            </div>
          </AppCard>
        </div>

        <div class="status-grid">
          <AppAlert variant="success" :live="false">
            <template #title>Build deployed</template>
            Token bundle compiled with zero missing role variables.
          </AppAlert>

          <AppAlert variant="warning" :live="false">
            <template #title>
              {{
                contrastSummary.failing > 0
                  ? `${contrastSummary.failing} contrast check below AA`
                  : 'Verify mid-tone contrast'
              }}
            </template>
            {{
              contrastSummary.failing > 0
                ? 'Open the Contrast tab to inspect or fine-tune lightness.'
                : 'All current role pairs meet WCAG AA for normal text.'
            }}
          </AppAlert>

          <AppAlert variant="error" :live="false">
            <template #title>Sync interrupted</template>
            Remote token registry timed out. Local changes remain intact.
          </AppAlert>

          <AppAlert variant="info" :live="false">
            <template #title>Perceptual OKLCH active</template>
            {{
              store.statusHueMode === 'accessible'
                ? 'Status hues use stepped CVD-safe lightness and hue separation.'
                : `Status hues are currently ${store.statusHueMode} relative to the base color.`
            }}
          </AppAlert>
        </div>
      </div>

      <div v-else class="preview-editorial">
        <div class="editorial-hero">
          <AppHero class="editorial-hero__copy">
            <template #title>Color systems built on perceptual math</template>
            Generate balanced brand accents, tinted neutrals, and WCAG-verified foreground pairs
            from a single base color.
            <template #actions>
              <AppInput
                id="signup-email"
                v-model="editorialEmail"
                label="Work email"
                label-hidden
                type="email"
                autocomplete="email"
                placeholder="name@company.com"
                class="editorial-hero__input"
              />
              <AppButton variant="primary">Create theme</AppButton>
              <AppButton v-if="store.semanticPalette.secondary" variant="secondary">
                Explore tokens
              </AppButton>
              <AppButton v-if="store.semanticPalette.tertiary" variant="tertiary">
                View docs
              </AppButton>
            </template>
          </AppHero>

          <div class="editorial-swatch-panel" aria-hidden="true">
            <div
              v-for="(hex, index) in store.simulatedPalette"
              :key="index"
              class="editorial-swatch-panel__band"
              :style="{ backgroundColor: hex }"
            />
          </div>
        </div>

        <div class="editorial-pillars">
          <AppCard>
            <template #title>Uniform lightness</template>
            Harmonies rotate around OKLCH hue angles without unexpected luminance jumps between
            yellows and blues.
          </AppCard>

          <AppCard>
            <template #title>
              <span class="editorial-card__title-row">
                Dual-mode neutrals
                <AppBadge :variant="store.semanticPalette.secondary ? 'secondary' : 'primary'">
                  {{ store.resolvedThemeMode }}
                </AppBadge>
              </span>
            </template>
            Canvas, elevated surfaces, and body ink derive automatically with subtle base-hue
            tinting.
          </AppCard>

          <AppCard>
            <template #title>Gamut-safe deltas</template>
            Per-color fine-tuning clamps chroma into sRGB via binary search while preserving hue and
            lightness.
          </AppCard>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.stage-frame {
  border: 1px solid var(--border-default);
  border-radius: var(--radius-lg);
  background-color: var(--color-background);
  box-shadow: var(--shadow-card);
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease;
}

.stage-frame__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.65rem 1rem;
  border-radius: calc(var(--radius-lg) - 1px) calc(var(--radius-lg) - 1px) 0 0;
  border-bottom: 1px solid var(--border-subtle);
  background-color: var(--color-surface);
}

.stage-frame__controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.stage-frame__sim-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 0.75rem;
  padding: 0.5rem 1rem;
  border-bottom: 1px solid var(--border-subtle);
  background-color: color-mix(in oklab, var(--color-primary) 9%, var(--color-surface));
}

.stage-frame__sim-copy {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.25rem 0.6rem;
}

.stage-frame__sim-name {
  font-family: var(--font-sans);
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--color-text);
}

.stage-frame__sim-note {
  font-size: 0.73rem;
  color: var(--text-secondary);
}

.stage-frame__sim-reset-icon {
  width: 0.75rem;
  height: 0.75rem;
  flex-shrink: 0;
}

.stage-frame__canvas {
  border-radius: 0 0 calc(var(--radius-lg) - 1px) calc(var(--radius-lg) - 1px);
  overflow: hidden;
  background-color: var(--color-background);
  color: var(--color-text);
}

.stage-frame__canvas--simulated {
  --border-subtle: color-mix(in oklab, var(--color-text) 10%, transparent);
  --border-default: color-mix(in oklab, var(--color-text) 18%, transparent);
  --border-control: color-mix(in oklab, var(--color-text) 48%, transparent);
  --border-strong: color-mix(in oklab, var(--color-text) 56%, transparent);
  --text-secondary: color-mix(in oklab, var(--color-text) 74%, transparent);
  --text-muted: color-mix(in oklab, var(--color-text) 66%, transparent);
  --accent-text: color-mix(in oklab, var(--color-primary) 42%, var(--color-text));
  --focus-ring: color-mix(in oklab, var(--color-primary) 50%, var(--color-text));
  --surface-subtle: color-mix(in oklab, var(--color-text) 4%, transparent);
  --surface-hover: color-mix(in oklab, var(--color-text) 7%, transparent);
  --surface-active: color-mix(in oklab, var(--color-text) 11%, transparent);
}

:global(html.dark) .stage-frame__canvas--simulated {
  --border-subtle: color-mix(in oklab, var(--color-text) 11%, transparent);
  --border-default: color-mix(in oklab, var(--color-text) 18%, transparent);
  --border-control: color-mix(in oklab, var(--color-text) 40%, transparent);
  --border-strong: color-mix(in oklab, var(--color-text) 52%, transparent);
  --text-muted: color-mix(in oklab, var(--color-text) 64%, transparent);
  --accent-text: color-mix(in oklab, var(--color-primary) 35%, var(--color-text));
  --focus-ring: color-mix(in oklab, var(--color-primary) 45%, var(--color-text));
}

.stage-frame__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
}

.stage-frame__title {
  font-family: var(--font-sans);
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-text);
}

.stage-frame__tag {
  padding: 0.14rem 0.45rem;
  border-radius: var(--radius-xs);
  border: 1px solid var(--border-subtle);
  background-color: var(--surface-subtle);
  font-family: var(--font-mono);
  font-size: 0.68rem;
  color: var(--text-muted);
  text-transform: capitalize;
}

.preview-workspace {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  padding: 1.35rem;
}

.preview-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding-bottom: 1.15rem;
  border-bottom: 1px solid var(--border-subtle);
}

.preview-header__copy {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.preview-header__title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
}

.preview-header__title {
  margin: 0;
  font-family: var(--font-sans);
  font-size: 1.2rem;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--color-text);
}

.preview-header__subtitle {
  margin: 0;
  font-size: 0.85rem;
  color: var(--text-secondary);
}

.preview-header__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(11.5rem, 1fr));
  gap: 0.85rem;
}

.metric-card :deep(.app-card__body) {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.metric-card__label {
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--text-muted);
}

.metric-card__value-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
}

.metric-card__value {
  font-family: var(--font-sans);
  font-size: 1.35rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
  color: var(--color-text);
}

.metric-card__delta {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-variant-numeric: tabular-nums;
  color: var(--text-muted);
}

.metric-card__bar {
  height: 0.35rem;
  border-radius: var(--radius-pill);
  background-color: var(--surface-active);
  overflow: hidden;
}

.metric-card__bar-fill {
  display: block;
  height: 100%;
  border-radius: var(--radius-pill);
  background-color: var(--color-primary);
  transition:
    width 0.2s ease,
    background-color 0.2s ease;
}

.metric-card__strip {
  display: flex;
  height: 0.35rem;
  border-radius: var(--radius-pill);
  overflow: hidden;
}

.metric-card__strip-segment {
  flex: 1;
  forced-color-adjust: none;
}

.metric-card__footnote {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-variant-numeric: tabular-nums;
  color: var(--text-muted);
}

.workspace-columns {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(16.5rem, 1fr));
  gap: 0.85rem;
}

.preview-card__lead {
  margin: 0 0 0.9rem;
  font-size: 0.825rem;
  color: var(--text-secondary);
}

.invite-form {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

.invite-form__input {
  flex: 1;
  min-width: 11rem;
}

.preview-card__demo-note {
  margin: -0.4rem 0 0.85rem;
  font-size: 0.74rem;
  color: var(--text-muted);
}

.activity-list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--border-subtle);
}

.activity-item {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.65rem 0;
  border-bottom: 1px solid var(--border-subtle);
}

.activity-item:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.activity-item__content {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}

.activity-item__name {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-text);
}

.activity-item__action {
  font-size: 0.78rem;
  color: var(--text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.activity-item__time {
  font-family: var(--font-mono);
  font-size: 0.7rem;
  font-variant-numeric: tabular-nums;
  color: var(--text-muted);
  flex-shrink: 0;
}

.role-list,
.role-ramp {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.role-row {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.5rem 0.6rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-subtle);
  background-color: var(--color-background);
}

.role-row__swatch {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  border-radius: var(--radius-xs);
  font-size: 0.75rem;
  font-weight: 600;
  flex-shrink: 0;
}

.role-row__swatch--primary {
  background-color: var(--color-primary);
  color: var(--color-on-primary);
}

.role-row__swatch--secondary {
  background-color: var(--color-secondary);
  color: var(--color-on-secondary);
}

.role-row__swatch--tertiary {
  background-color: var(--color-tertiary);
  color: var(--color-on-tertiary);
}

.role-row__meta {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}

.role-row__name {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-text);
}

.role-row__token,
.role-row__hex,
.role-ramp__hex {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-variant-numeric: tabular-nums;
  color: var(--text-muted);
}

.role-ramp__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
}

.role-ramp__chip {
  flex: 1;
  padding: 0.45rem 0.65rem;
  border-radius: var(--radius-sm);
  font-family: var(--font-mono);
  font-size: 0.74rem;
  font-weight: 500;
}

.status-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  gap: 0.65rem;
}

.preview-editorial {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  padding: 1.35rem;
}

.editorial-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(7rem, 0.65fr);
  gap: 1.25rem;
  align-items: stretch;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-subtle);
  background-color: var(--color-surface);
  overflow: hidden;
  box-shadow: var(--shadow-card);
}

.editorial-hero__copy {
  padding: 1.75rem;
}

.editorial-hero__input {
  min-width: 14rem;
}

.editorial-swatch-panel {
  display: flex;
  min-height: 11rem;
  border-left: 1px solid var(--border-subtle);
}

.editorial-swatch-panel__band {
  flex: 1;
  forced-color-adjust: none;
  transition: background-color 0.2s ease;
}

.editorial-pillars {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr));
  gap: 0.85rem;
}

.editorial-card__title-row {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
}

@media (min-width: 80rem) {
  .stage-frame {
    display: flex;
    flex-direction: column;
    max-height: 100%;
    min-height: 0;
  }

  .stage-frame__bar {
    position: relative;
    z-index: 2;
    flex-shrink: 0;
  }

  .stage-frame__sim-banner {
    flex-shrink: 0;
  }

  .stage-frame__canvas {
    flex: 1 1 auto;
    min-height: 0;
    overflow-x: hidden;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: var(--border-default) transparent;
  }
}

@media (max-width: 44rem) {
  .editorial-hero {
    grid-template-columns: 1fr;
  }

  .editorial-swatch-panel {
    min-height: 4rem;
    border-left: none;
    border-top: 1px solid var(--border-subtle);
  }
}
</style>
