<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, ref } from 'vue'
import { Globe, RotateCcw } from '@lucide/vue'
import ColorPicker from './components/controls/ColorPicker.vue'
import ThemeModeToggle from './components/controls/ThemeModeToggle.vue'
import AppChipButton from './components/controls/AppChipButton.vue'
import PaletteSwatches from './components/preview/PaletteSwatches.vue'
import AppNavbar from './components/preview/AppNavbar.vue'
import AppFooter from './components/preview/AppFooter.vue'
import AppHueWheel from './components/preview/AppHueWheel.vue'
import LivePreviewStage from './components/preview/LivePreviewStage.vue'
import { useThemeInjector } from './composables/useThemeInjector'
import { getNextRovingIndex } from './helpers/keyboard'
import { usePaletteStore } from './stores/paletteStore'

const PaletteFineTuner = defineAsyncComponent(
  () => import('./components/controls/PaletteFineTuner.vue'),
)
const ContrastReport = defineAsyncComponent(() => import('./components/preview/ContrastReport.vue'))
const ColorBlindnessAudit = defineAsyncComponent(
  () => import('./components/preview/ColorBlindnessAudit.vue'),
)
const SavedPalettes = defineAsyncComponent(() => import('./components/controls/SavedPalettes.vue'))
const ExportPanel = defineAsyncComponent(() => import('./components/export/ExportPanel.vue'))

type InspectorTab = 'palette' | 'tune' | 'contrast' | 'vision' | 'saved' | 'export'

interface InspectorTabItem {
  id: InspectorTab
  label: string
}

const INSPECTOR_TABS: readonly InspectorTabItem[] = [
  { id: 'palette', label: 'Palette' },
  { id: 'tune', label: 'Tune' },
  { id: 'contrast', label: 'Contrast' },
  { id: 'vision', label: 'Vision' },
  { id: 'saved', label: 'Saved' },
  { id: 'export', label: 'Export' },
]

const store = usePaletteStore()
const activeTab = ref<InspectorTab>('palette')
const mountedTabs = ref<Set<InspectorTab>>(new Set(['palette']))
const tabButtonRefs = ref<HTMLButtonElement[]>([])

const wheelColors = computed(() =>
  store.palette.map((hex, index) => ({ label: String(index), hex })),
)

const adjustedCount = computed(() => store.activeFineTuneCount)

const failingContrastCount = computed(
  () => store.activeContrastChecks.filter((check) => check.level === 'Fail').length,
)

const visionBadgeTooltip = computed(() => {
  const count = store.totalCvdIssueCount
  const unit = count === 1 ? 'color-vision issue' : 'color-vision issues'

  return `${count} ${unit} across Protanopia, Deuteranopia, Tritanopia & Achromatopsia`
})

function selectTab(tabId: InspectorTab) {
  activeTab.value = tabId
  if (!mountedTabs.value.has(tabId)) {
    mountedTabs.value = new Set([...mountedTabs.value, tabId])
  }
}

function onTabKeydown(event: KeyboardEvent, currentIndex: number) {
  const nextIndex = getNextRovingIndex(event.key, currentIndex, INSPECTOR_TABS.length, 'horizontal')
  if (nextIndex === null) return

  event.preventDefault()
  const nextTab = INSPECTOR_TABS[nextIndex]
  if (!nextTab) return

  selectTab(nextTab.id)
  tabButtonRefs.value[nextIndex]?.focus()
}

async function onOpenTune() {
  selectTab('tune')
  await nextTick()
  ;(document.getElementById('fine-tune-0-l') ?? document.getElementById('tab-tune'))?.focus()
}

async function onResetAllFineTuneAdjustments() {
  store.resetAllFineTuneAdjustments()
  await nextTick()
  ;(document.getElementById('fine-tune-0-l') ?? document.getElementById('tab-tune'))?.focus()
}

useThemeInjector()
</script>

<template>
  <div class="app-shell">
    <a href="#main-content" class="skip-link">Skip to main content</a>

    <AppNavbar>
      <template #brand>
        <span class="brand-title">Angel Front Themes</span>
      </template>
      <ThemeModeToggle />
    </AppNavbar>

    <main id="main-content" class="main" tabindex="-1">
      <div class="workspace">
        <section class="inspector" aria-label="Theme inspector">
          <div class="inspector__intro">
            <h1 class="inspector__eyebrow">OKLCH Theme Studio</h1>
            <p class="inspector__description">
              Choose a base color and harmony. Accents, tinted neutrals, status roles, and contrast
              checks update in real time.
            </p>
          </div>

          <div class="inspector__card">
            <ColorPicker />
          </div>

          <div class="inspector__tabs-wrap">
            <div class="inspector__tabs" role="tablist" aria-label="Inspector sections">
              <button
                v-for="(tab, index) in INSPECTOR_TABS"
                :id="`tab-${tab.id}`"
                :key="tab.id"
                ref="tabButtonRefs"
                type="button"
                role="tab"
                :aria-selected="activeTab === tab.id"
                :aria-controls="`tabpanel-${tab.id}`"
                :tabindex="activeTab === tab.id ? 0 : -1"
                class="inspector__tab"
                :class="{ 'inspector__tab--active': activeTab === tab.id }"
                @click="selectTab(tab.id)"
                @keydown="onTabKeydown($event, index)"
              >
                <span>{{ tab.label }}</span>
                <span v-if="tab.id === 'tune' && adjustedCount > 0" class="inspector__badge">
                  {{ adjustedCount }}
                </span>
                <span
                  v-else-if="tab.id === 'contrast' && failingContrastCount > 0"
                  class="inspector__badge inspector__badge--warn"
                  :title="`${failingContrastCount} failing WCAG AA contrast checks`"
                >
                  {{ failingContrastCount }}
                  <span class="visually-hidden"> failing contrast checks</span>
                </span>
                <span
                  v-else-if="tab.id === 'vision' && store.totalCvdIssueCount > 0"
                  class="inspector__badge inspector__badge--warn"
                  :title="visionBadgeTooltip"
                >
                  {{ store.totalCvdIssueCount }}
                  <span class="visually-hidden"> color-vision issues</span>
                </span>
                <span
                  v-else-if="tab.id === 'saved' && store.savedPalettes.length > 0"
                  class="inspector__badge"
                >
                  {{ store.savedPalettes.length }}
                </span>
              </button>
            </div>

            <div
              v-show="activeTab === 'palette'"
              id="tabpanel-palette"
              role="tabpanel"
              aria-labelledby="tab-palette"
              class="inspector__tabpanel"
            >
              <div class="palette-overview">
                <div class="palette-overview__wheel">
                  <h2 class="section-heading">Hue geometry</h2>
                  <AppHueWheel :colors="wheelColors" />
                  <p class="section-caption">
                    Plotted on the perceptual OKLCH hue circle. Ring marks the base color.
                  </p>
                </div>

                <div class="palette-overview__swatches">
                  <h2 class="section-heading">Generated roles</h2>
                  <PaletteSwatches />
                </div>
              </div>
            </div>

            <div
              v-show="activeTab === 'tune'"
              id="tabpanel-tune"
              role="tabpanel"
              aria-labelledby="tab-tune"
              class="inspector__tabpanel"
            >
              <div class="section-header">
                <div>
                  <h2 class="section-heading">Per-role fine-tuning</h2>
                  <p class="section-caption">
                    Gamut-safe OKLCH deltas persist per slot when swapping base colors or harmonies.
                  </p>
                </div>
                <AppChipButton
                  v-if="adjustedCount > 0"
                  variant="ghost"
                  @click="onResetAllFineTuneAdjustments"
                >
                  <RotateCcw class="reset-icon" aria-hidden="true" />
                  Reset all
                </AppChipButton>
              </div>
              <PaletteFineTuner v-if="mountedTabs.has('tune')" />
            </div>

            <div
              v-show="activeTab === 'contrast'"
              id="tabpanel-contrast"
              role="tabpanel"
              aria-labelledby="tab-contrast"
              class="inspector__tabpanel"
            >
              <div class="section-header">
                <div>
                  <h2 class="section-heading">WCAG 2.x contrast</h2>
                  <p class="section-caption">
                    Select any role chip to inspect the exact foreground and background hex pair.
                  </p>
                </div>
              </div>
              <ContrastReport v-if="mountedTabs.has('contrast')" />
            </div>

            <div
              v-show="activeTab === 'vision'"
              id="tabpanel-vision"
              role="tabpanel"
              aria-labelledby="tab-vision"
              class="inspector__tabpanel"
            >
              <div class="section-header">
                <div>
                  <h2 class="section-heading">Color vision &amp; blindness</h2>
                  <p class="section-caption">
                    Check distinguishability across brand and status roles, inspect WCAG drops under
                    CVD, and simulate directly on the live preview.
                  </p>
                </div>
              </div>
              <ColorBlindnessAudit
                v-if="mountedTabs.has('vision')"
                @open-tune="onOpenTune"
              />
            </div>

            <div
              v-show="activeTab === 'saved'"
              id="tabpanel-saved"
              role="tabpanel"
              aria-labelledby="tab-saved"
              class="inspector__tabpanel"
            >
              <SavedPalettes v-if="mountedTabs.has('saved')" />
            </div>

            <div
              v-show="activeTab === 'export'"
              id="tabpanel-export"
              role="tabpanel"
              aria-labelledby="tab-export"
              class="inspector__tabpanel"
            >
              <ExportPanel v-if="mountedTabs.has('export')" />
            </div>
          </div>
        </section>

        <section class="stage" aria-label="Live theme preview">
          <LivePreviewStage />
        </section>
      </div>
    </main>

    <AppFooter>
      <div class="app-footer__meta">
        <span class="app-footer__mono"
          >OKLCH color engine &middot; Vue 3 + Pinia &middot; 2026</span
        >
        <span>Derived algorithmically from a single base color</span>
      </div>
      <div class="app-footer__links">
        <a
          class="app-footer__link"
          href="https://www.angeldlt.dev/"
          target="_blank"
          rel="noopener noreferrer"
        >
          <Globe class="app-footer__link-icon" aria-hidden="true" />
          Portfolio<span class="visually-hidden"> (opens in a new tab)</span>
        </a>
        <a
          class="app-footer__link"
          href="https://github.com/AngelDev2110"
          target="_blank"
          rel="noopener noreferrer"
        >
          <svg
            class="app-footer__link-icon"
            viewBox="0 0 16 16"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"
            />
          </svg>
          GitHub<span class="visually-hidden"> (opens in a new tab)</span>
        </a>
        <a
          class="app-footer__link"
          href="https://www.linkedin.com/in/angel-de-la-torre-alcantar/"
          target="_blank"
          rel="noopener noreferrer"
        >
          <svg
            class="app-footer__link-icon"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"
            />
          </svg>
          LinkedIn<span class="visually-hidden"> (opens in a new tab)</span>
        </a>
      </div>
    </AppFooter>
  </div>
</template>

<style scoped>
.app-shell {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.brand-title {
  margin: 0;
  font-size: inherit;
  font-weight: inherit;
  line-height: 1;
}

.main {
  flex: 1;
}

.main:focus {
  outline: none;
}

.workspace {
  display: flex;
  flex-direction: column;
  gap: 2rem;
  max-width: 64rem;
  margin: 0 auto;
  padding: 1.5rem 1.5rem 3rem;
}

.inspector {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.inspector__intro {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.inspector__eyebrow {
  margin: 0;
  font-family: var(--font-sans);
  font-size: 1.05rem;
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.25;
  color: var(--color-text);
}

.inspector__description {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.5;
  color: var(--text-secondary);
}

.inspector__card {
  padding: 1.1rem;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-subtle);
  background-color: var(--color-surface);
  box-shadow: var(--shadow-card);
}

.inspector__tabs-wrap {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.inspector__tabs {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  padding: 3px;
  border-radius: calc(var(--radius-sm) + 3px);
  border: 1px solid var(--border-subtle);
  background-color: var(--surface-subtle);
  overflow-x: auto;
}

.inspector__tab {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
  min-height: 2rem;
  padding: 0.35rem 0.48rem;
  border: none;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-secondary);
  font-family: var(--font-sans);
  font-size: 0.78rem;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease,
    box-shadow 0.15s ease;
}

.inspector__tab:hover {
  color: var(--color-text);
}

.inspector__tab--active {
  background-color: var(--color-surface);
  color: var(--color-text);
  font-weight: 600;
  box-shadow: var(--shadow-card);
}

.inspector__badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.15rem;
  height: 1.15rem;
  padding: 0 0.3rem;
  border-radius: var(--radius-pill);
  background-color: var(--surface-active);
  font-family: var(--font-mono);
  font-size: 0.65rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--color-text);
}

.inspector__badge--warn {
  background-color: color-mix(
    in oklab,
    var(--color-error) var(--status-bg-weight),
    var(--color-surface)
  );
  color: color-mix(in oklab, var(--color-error) var(--status-text-weight), var(--color-text));
}

.inspector__tabpanel {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.palette-overview {
  display: grid;
  grid-template-columns: minmax(10.5rem, 12.5rem) minmax(0, 1fr);
  gap: 1.15rem;
  align-items: start;
}

.palette-overview__wheel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  padding: 0.9rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-subtle);
  background-color: var(--color-surface);
  box-shadow: var(--shadow-card);
  text-align: center;
}

.palette-overview__swatches {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.section-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

.section-heading {
  margin: 0;
  font-family: var(--font-sans);
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-text);
}

.section-caption {
  margin: 0.15rem 0 0;
  font-size: 0.75rem;
  line-height: 1.45;
  color: var(--text-muted);
}

.reset-icon {
  width: 0.78rem;
  height: 0.78rem;
  flex-shrink: 0;
}

.app-footer__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem 1.25rem;
}

.app-footer__mono {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
  color: var(--color-text);
}

.app-footer__links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem 1.2rem;
}

.app-footer__link {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 1.5rem;
  padding: 0.2rem 0.15rem;
  color: var(--text-secondary);
  font-weight: 500;
  text-decoration: none;
  transition: color 0.15s ease;
}

.app-footer__link:hover,
.app-footer__link:focus-visible {
  color: var(--accent-text);
}

.app-footer__link-icon {
  width: 0.85rem;
  height: 0.85rem;
  flex-shrink: 0;
}

@media (max-width: 38rem) {
  .palette-overview {
    grid-template-columns: 1fr;
  }
}

@media (min-width: 80rem) {
  .app-shell {
    height: 100vh;
    height: 100dvh;
    overflow: hidden;
  }

  .main {
    min-height: 0;
    overflow: hidden;
  }

  .workspace {
    display: grid;
    grid-template-columns: minmax(27rem, 33.5rem) minmax(0, 1fr);
    align-items: stretch;
    gap: 2rem;
    height: 100%;
    min-height: 0;
    max-width: 104rem;
    padding: 0 2rem;
  }

  .inspector {
    height: 100%;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-gutter: stable;
    scrollbar-width: thin;
    scrollbar-color: var(--border-default) transparent;
    padding-block: 1.75rem 2.75rem;
    padding-inline: 0.25rem;
    margin-inline: -0.25rem;
  }

  .stage {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    padding-block: 1.75rem;
  }
}
</style>
