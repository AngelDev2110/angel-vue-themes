<script setup lang="ts">
import { computed, ref } from 'vue'
import { useClipboard } from '@vueuse/core'
import { Copy, Check, Download } from '@lucide/vue'
import { usePaletteStore } from '../../stores/paletteStore'
import { downloadTextFile } from '../../helpers/downloadTextFile'
import {
  toCssVariables,
  toCssVariablesForBothModes,
  toJsonTheme,
  toJsonThemeForBothModes,
  toScssVariables,
  toScssVariablesForBothModes,
  toTailwindTheme,
  toTailwindThemeForBothModes,
} from '../../composables/useThemeExporter'
import AppSegmentedControl from '../controls/AppSegmentedControl.vue'

type ExportFormat = 'css' | 'scss' | 'tailwind' | 'json'
type ExportScope = 'current' | 'both'

const EXPORT_FORMAT_OPTIONS: { value: ExportFormat; label: string }[] = [
  { value: 'css', label: 'CSS' },
  { value: 'scss', label: 'Sass' },
  { value: 'tailwind', label: 'Tailwind' },
  { value: 'json', label: 'JSON' },
]

const EXPORT_SCOPE_OPTIONS: { value: ExportScope; label: string }[] = [
  { value: 'current', label: 'current theme' },
  { value: 'both', label: 'light + dark' },
]

const SINGLE_MODE_EXPORTERS: Record<
  ExportFormat,
  (themeVariables: Record<string, string>) => string
> = {
  css: toCssVariables,
  scss: toScssVariables,
  tailwind: toTailwindTheme,
  json: toJsonTheme,
}

const BOTH_MODES_EXPORTERS: Record<
  ExportFormat,
  (light: Record<string, string>, dark: Record<string, string>) => string
> = {
  css: toCssVariablesForBothModes,
  scss: toScssVariablesForBothModes,
  tailwind: toTailwindThemeForBothModes,
  json: toJsonThemeForBothModes,
}

const EXPORT_FORMAT_FILES: Record<ExportFormat, { fileName: string; mimeType: string }> = {
  css: { fileName: 'theme.css', mimeType: 'text/css' },
  scss: { fileName: 'theme.scss', mimeType: 'text/x-scss' },
  tailwind: { fileName: 'tailwind-theme.css', mimeType: 'text/css' },
  json: { fileName: 'theme.json', mimeType: 'application/json' },
}

const store = usePaletteStore()
const selectedFormat = ref<ExportFormat>('css')
const selectedScope = ref<ExportScope>('current')

const activeFile = computed(() => EXPORT_FORMAT_FILES[selectedFormat.value])

const exportedSnippet = computed(() =>
  selectedScope.value === 'both'
    ? BOTH_MODES_EXPORTERS[selectedFormat.value](
        store.lightThemeVariables,
        store.darkThemeVariables,
      )
    : SINGLE_MODE_EXPORTERS[selectedFormat.value](store.themeVariables),
)

const {
  copy,
  copied,
  isSupported: isCopySupported,
} = useClipboard({
  source: exportedSnippet,
  legacy: true,
})

function onFormatChange(value: string) {
  selectedFormat.value = value as ExportFormat
}

function onScopeChange(value: string) {
  selectedScope.value = value as ExportScope
}

function onDownload() {
  const { fileName, mimeType } = activeFile.value
  downloadTextFile(fileName, exportedSnippet.value, mimeType)
}
</script>

<template>
  <div class="export-panel">
    <div class="export-panel__header">
      <div class="export-panel__control">
        <span id="export-format" class="export-panel__label">Format</span>
        <AppSegmentedControl
          :options="EXPORT_FORMAT_OPTIONS"
          :model-value="selectedFormat"
          aria-labelledby="export-format"
          @update:model-value="onFormatChange"
        />
      </div>

      <div class="export-panel__control">
        <span id="export-scope" class="export-panel__label">Scope</span>
        <AppSegmentedControl
          :options="EXPORT_SCOPE_OPTIONS"
          :model-value="selectedScope"
          aria-labelledby="export-scope"
          @update:model-value="onScopeChange"
        />
      </div>
    </div>

    <div class="export-panel__code-wrap">
      <div class="export-panel__code-bar">
        <span class="export-panel__filename">{{ activeFile.fileName }}</span>
        <div class="export-panel__actions">
          <button
            v-if="isCopySupported"
            type="button"
            class="export-panel__action"
            :aria-label="copied ? 'Copied' : 'Copy to clipboard'"
            @click="copy()"
          >
            <component
              :is="copied ? Check : Copy"
              class="export-panel__action-icon"
              aria-hidden="true"
            />
            {{ copied ? 'Copied' : 'Copy' }}
          </button>

          <button type="button" class="export-panel__action" @click="onDownload">
            <Download class="export-panel__action-icon" aria-hidden="true" />
            Download
          </button>
        </div>
      </div>

      <pre
        class="export-panel__code"
        role="region"
        tabindex="0"
        :aria-label="`${activeFile.fileName} exported tokens`"
      ><code>{{ exportedSnippet }}</code></pre>
    </div>

    <p class="visually-hidden" role="status">
      {{ copied ? `Copied ${activeFile.fileName} to clipboard` : '' }}
    </p>
  </div>
</template>

<style scoped>
.export-panel {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.export-panel__header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 0.75rem 1rem;
}

.export-panel__control {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.export-panel__label {
  font-family: var(--font-sans);
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--color-text);
}

.export-panel__code-wrap {
  border-radius: var(--radius-md);
  border: 1px solid var(--border-default);
  background-color: var(--color-surface);
  overflow: hidden;
  box-shadow: var(--shadow-card);
}

.export-panel__code-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.45rem 0.65rem 0.45rem 0.85rem;
  border-bottom: 1px solid var(--border-subtle);
  background-color: var(--surface-subtle);
}

.export-panel__filename {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  color: var(--text-secondary);
}

.export-panel__actions {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.export-panel__action {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 1.75rem;
  padding: 0.25rem 0.6rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-control);
  background-color: var(--color-surface);
  color: var(--color-text);
  font-family: var(--font-sans);
  font-size: 0.75rem;
  font-weight: 500;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
}

.export-panel__action:hover {
  border-color: var(--border-strong);
  background-color: var(--surface-hover);
}

.export-panel__action-icon {
  width: 0.8rem;
  height: 0.8rem;
  flex-shrink: 0;
}

.export-panel__code {
  margin: 0;
  padding: 0.9rem 1rem;
  max-height: 22rem;
  overflow: auto;
  background-color: var(--color-background);
  color: var(--color-text);
  font-family: var(--font-mono);
  font-size: 0.78rem;
  font-variant-numeric: tabular-nums;
  line-height: 1.55;
}
</style>
