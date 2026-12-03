<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { onClickOutside } from '@vueuse/core'
import { BookmarkPlus, Check, Trash2 } from '@lucide/vue'
import { usePaletteStore } from '../../stores/paletteStore'
import { hexToOklch, oklchToHex } from '../../composables/useColorMath'
import { generateHarmony } from '../../composables/useHarmonyGenerator'
import { applyAdjustment, NO_ADJUSTMENT } from '../../composables/useColorFineTuning'
import AppChipButton from './AppChipButton.vue'

const store = usePaletteStore()
const pendingDeleteId = ref<string | null>(null)
const statusAnnouncement = ref('')
const listRef = ref<HTMLElement | null>(null)
const saveButtonRef = ref<InstanceType<typeof AppChipButton> | null>(null)

onClickOutside(listRef, () => {
  pendingDeleteId.value = null
})

const SAVED_AT_FORMAT_OPTIONS: Intl.DateTimeFormatOptions = {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
}

const savedAtFormatter = new Intl.DateTimeFormat(undefined, SAVED_AT_FORMAT_OPTIONS)

function formatSavedAt(savedAt: string): string {
  const parsed = new Date(savedAt)
  return Number.isNaN(parsed.getTime()) ? '' : savedAtFormatter.format(parsed)
}

const savedPalettePreviews = computed(() =>
  store.savedPalettes.map((saved) => ({
    ...saved,
    swatches: generateHarmony(saved.harmonyType, hexToOklch(saved.baseColor)).map((oklch, index) =>
      oklchToHex(applyAdjustment(oklch, saved.fineTuneAdjustments?.[index] ?? NO_ADJUSTMENT)),
    ),
    savedAtLabel: formatSavedAt(saved.savedAt),
  })),
)

function onSave() {
  store.saveCurrentPalette()
  statusAnnouncement.value = 'Palette saved to library.'
}

function onLoad(id: string) {
  pendingDeleteId.value = null
  store.loadSavedPalette(id)
  statusAnnouncement.value = 'Saved palette loaded.'
}

async function onDeleteClick(id: string) {
  if (pendingDeleteId.value !== id) {
    pendingDeleteId.value = id
    statusAnnouncement.value = 'Press delete again to permanently remove this palette.'
    return
  }

  const deletedIndex = store.savedPalettes.findIndex((saved) => saved.id === id)
  store.deleteSavedPalette(id)
  pendingDeleteId.value = null
  statusAnnouncement.value = 'Saved palette deleted.'

  await nextTick()
  const remainingLoadButtons = listRef.value?.querySelectorAll<HTMLButtonElement>(
    '.saved-palette__load',
  )
  if (remainingLoadButtons && remainingLoadButtons.length > 0) {
    const nextFocusIndex = Math.min(Math.max(deletedIndex, 0), remainingLoadButtons.length - 1)
    remainingLoadButtons[nextFocusIndex]?.focus()
    return
  }

  ;(saveButtonRef.value?.$el as HTMLElement | undefined)?.focus()
}
</script>

<template>
  <div class="saved-palettes">
    <div class="saved-palettes__header">
      <h2 class="saved-palettes__label">Saved palettes</h2>
      <AppChipButton
        ref="saveButtonRef"
        class="saved-palettes__save"
        :disabled="store.isCurrentPaletteSaved"
        @click="onSave"
      >
        <component
          :is="store.isCurrentPaletteSaved ? Check : BookmarkPlus"
          class="saved-palettes__save-icon"
          aria-hidden="true"
        />
        {{ store.isCurrentPaletteSaved ? 'Saved' : 'Save current' }}
      </AppChipButton>
    </div>

    <p v-if="savedPalettePreviews.length === 0" class="saved-palettes__empty">
      No saved palettes yet. Pick a color and harmony, then save it to build a reusable library.
    </p>

    <ul v-else ref="listRef" class="saved-palettes__list" role="list">
      <li v-for="saved in savedPalettePreviews" :key="saved.id" class="saved-palette">
        <button type="button" class="saved-palette__load" @click="onLoad(saved.id)">
          <span class="visually-hidden">Load palette: </span>
          <span class="saved-palette__swatches" aria-hidden="true">
            <span
              v-for="(hex, index) in saved.swatches"
              :key="index"
              class="saved-palette__swatch"
              :style="{ backgroundColor: hex }"
            />
          </span>
          <span class="saved-palette__meta">
            <span class="saved-palette__harmony">{{ saved.harmonyType }}</span>
            <span class="saved-palette__date">
              <span class="saved-palette__hex">{{ saved.baseColor }}</span>
              &middot; {{ saved.savedAtLabel }}
            </span>
          </span>
        </button>

        <button
          type="button"
          class="saved-palette__delete"
          :class="{ 'saved-palette__delete--confirm': pendingDeleteId === saved.id }"
          :aria-label="
            pendingDeleteId === saved.id
              ? `Delete? Confirm permanent removal of palette saved ${saved.savedAtLabel}`
              : `Delete palette saved ${saved.savedAtLabel}`
          "
          @click="onDeleteClick(saved.id)"
          @keydown.esc="pendingDeleteId = null"
        >
          <Trash2
            v-if="pendingDeleteId !== saved.id"
            class="saved-palette__delete-icon"
            aria-hidden="true"
          />
          <span v-else class="saved-palette__delete-confirm">Delete?</span>
        </button>
      </li>
    </ul>

    <p class="visually-hidden" role="status">{{ statusAnnouncement }}</p>
  </div>
</template>

<style scoped>
.saved-palettes {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.saved-palettes__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.saved-palettes__label {
  margin: 0;
  font-family: var(--font-sans);
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--color-text);
}

.saved-palettes__save-icon {
  width: 0.875rem;
  height: 0.875rem;
  flex-shrink: 0;
}

.saved-palettes__empty {
  margin: 0;
  padding: 1rem;
  border-radius: var(--radius-md);
  border: 1px dashed var(--border-default);
  background-color: var(--surface-subtle);
  font-size: 0.8125rem;
  line-height: 1.5;
  color: var(--text-muted);
}

.saved-palettes__list {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.saved-palette {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.saved-palette__load {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.5rem 0.65rem;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  background-color: var(--color-surface);
  cursor: pointer;
  text-align: left;
  box-shadow: var(--shadow-card);
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
}

.saved-palette__load:hover {
  border-color: var(--border-strong);
  background-color: var(--surface-hover);
}

.saved-palette__swatches {
  display: flex;
  width: 3.75rem;
  height: 1.6rem;
  flex-shrink: 0;
  border-radius: var(--radius-xs);
  overflow: hidden;
  border: 1px solid var(--border-default);
}

.saved-palette__swatch {
  flex: 1;
  height: 100%;
  forced-color-adjust: none;
}

.saved-palette__meta {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  min-width: 0;
}

.saved-palette__harmony {
  font-family: var(--font-sans);
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--color-text);
  text-transform: capitalize;
}

.saved-palette__date {
  font-size: 0.72rem;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.saved-palette__hex {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}

.saved-palette__delete {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 2rem;
  height: 2rem;
  padding: 0 0.45rem;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
}

.saved-palette__delete:hover {
  background-color: var(--surface-hover);
  color: var(--color-text);
}

.saved-palette__delete-icon {
  width: 0.9rem;
  height: 0.9rem;
  flex-shrink: 0;
}

.saved-palette__delete--confirm {
  padding: 0 0.6rem;
  border-color: color-mix(in oklab, var(--color-error) var(--status-border-weight), transparent);
  background-color: color-mix(
    in oklab,
    var(--color-error) var(--status-bg-weight),
    var(--color-surface)
  );
  color: color-mix(in oklab, var(--color-error) var(--status-text-weight), var(--color-text));
}

.saved-palette__delete--confirm:hover {
  background-color: color-mix(in oklab, var(--color-error) 18%, var(--color-surface));
  color: color-mix(in oklab, var(--color-error) var(--status-text-weight), var(--color-text));
}

.saved-palette__delete-confirm {
  font-family: var(--font-sans);
  font-size: 0.72rem;
  font-weight: 600;
  white-space: nowrap;
}
</style>
