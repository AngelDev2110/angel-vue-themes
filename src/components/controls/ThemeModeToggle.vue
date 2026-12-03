<script setup lang="ts">
import { computed, ref } from 'vue'
import { onClickOutside } from '@vueuse/core'
import { Sun, Moon, Monitor, ChevronDown } from '@lucide/vue'
import { usePaletteStore } from '../../stores/paletteStore'
import AppSegmentedControl from './AppSegmentedControl.vue'
import AppChipButton from './AppChipButton.vue'

const store = usePaletteStore()

const THEME_MODE_OPTIONS = [
  { value: 'light', label: 'light', icon: Sun },
  { value: 'dark', label: 'dark', icon: Moon },
  { value: 'auto', label: 'auto', icon: Monitor },
] as const

const isMenuOpen = ref(false)
const activeIndex = ref(0)
const dropdownRef = ref<HTMLElement | null>(null)

const currentOptionIndex = computed(() =>
  Math.max(
    0,
    THEME_MODE_OPTIONS.findIndex((option) => option.value === store.themeModePreference),
  ),
)

const currentOption = computed(() => THEME_MODE_OPTIONS[currentOptionIndex.value]!)

const activeOptionId = computed(() =>
  isMenuOpen.value
    ? `theme-mode-option-${THEME_MODE_OPTIONS[activeIndex.value]?.value}`
    : undefined,
)

onClickOutside(dropdownRef, () => {
  isMenuOpen.value = false
})

function openMenu() {
  activeIndex.value = currentOptionIndex.value
  isMenuOpen.value = true
}

function closeMenu() {
  isMenuOpen.value = false
}

function toggleMenu() {
  if (isMenuOpen.value) {
    closeMenu()
  } else {
    openMenu()
  }
}

function onThemeModeChange(value: string) {
  store.setThemeMode(value as 'light' | 'dark' | 'auto')
  closeMenu()
}

function moveActiveOption(delta: number) {
  if (!isMenuOpen.value) {
    openMenu()
    return
  }

  const count = THEME_MODE_OPTIONS.length
  activeIndex.value = (activeIndex.value + delta + count) % count
}

function onTriggerKeydown(event: KeyboardEvent) {
  const normalizedKey = event.key.toLowerCase()
  if ((normalizedKey === 'escape' || normalizedKey === 'esc') && isMenuOpen.value) {
    event.preventDefault()
    closeMenu()
    return
  }

  if (event.key === 'Tab' && isMenuOpen.value) {
    closeMenu()
    return
  }

  if (event.key === 'ArrowDown') {
    event.preventDefault()
    moveActiveOption(1)
    return
  }

  if (event.key === 'ArrowUp') {
    event.preventDefault()
    moveActiveOption(-1)
    return
  }

  if (isMenuOpen.value && event.key === 'Home') {
    event.preventDefault()
    activeIndex.value = 0
    return
  }

  if (isMenuOpen.value && event.key === 'End') {
    event.preventDefault()
    activeIndex.value = THEME_MODE_OPTIONS.length - 1
    return
  }

  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    if (isMenuOpen.value) {
      const selected = THEME_MODE_OPTIONS[activeIndex.value]
      if (selected) onThemeModeChange(selected.value)
    } else {
      openMenu()
    }
  }
}

function onDropdownFocusout(event: FocusEvent) {
  if (!isMenuOpen.value) return
  const nextTarget = event.relatedTarget as Node | null
  if (nextTarget && dropdownRef.value?.contains(nextTarget)) return
  closeMenu()
}
</script>

<template>
  <div class="theme-mode-toggle">
    <span id="theme-mode" class="theme-mode-toggle__label">Theme</span>

    <AppSegmentedControl
      class="theme-mode-toggle__segmented"
      :options="[...THEME_MODE_OPTIONS]"
      :model-value="store.themeModePreference"
      aria-labelledby="theme-mode"
      @update:model-value="onThemeModeChange"
    />

    <div ref="dropdownRef" class="theme-mode-toggle__dropdown" @focusout="onDropdownFocusout">
      <AppChipButton
        variant="background"
        class="theme-mode-toggle__trigger"
        role="combobox"
        aria-haspopup="listbox"
        :aria-expanded="isMenuOpen"
        :aria-controls="isMenuOpen ? 'theme-mode-menu' : undefined"
        :aria-activedescendant="activeOptionId"
        aria-labelledby="theme-mode theme-mode-value"
        @click="toggleMenu"
        @keydown="onTriggerKeydown"
        @keypress.enter.prevent
        @keyup.space.prevent
      >
        <component :is="currentOption.icon" class="theme-mode-toggle__icon" aria-hidden="true" />
        <span id="theme-mode-value" class="theme-mode-toggle__trigger-label">{{
          currentOption.label
        }}</span>
        <ChevronDown
          class="theme-mode-toggle__chevron"
          :class="{ 'theme-mode-toggle__chevron--open': isMenuOpen }"
          aria-hidden="true"
        />
      </AppChipButton>

      <ul
        v-if="isMenuOpen"
        id="theme-mode-menu"
        class="theme-mode-toggle__menu"
        role="listbox"
        aria-labelledby="theme-mode"
        @mousedown.prevent
      >
        <li
          v-for="(option, index) in THEME_MODE_OPTIONS"
          :id="`theme-mode-option-${option.value}`"
          :key="option.value"
          role="option"
          :aria-selected="option.value === store.themeModePreference"
          class="theme-mode-toggle__menu-item"
          :class="{
            'theme-mode-toggle__menu-item--active': option.value === store.themeModePreference,
            'theme-mode-toggle__menu-item--focused': index === activeIndex,
          }"
          @mouseenter="activeIndex = index"
          @click="onThemeModeChange(option.value)"
        >
          <component :is="option.icon" class="theme-mode-toggle__icon" aria-hidden="true" />
          {{ option.label }}
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.theme-mode-toggle {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}

.theme-mode-toggle__label {
  font-family: var(--font-sans);
  font-size: 0.78rem;
  font-weight: 500;
  color: var(--text-muted);
}

.theme-mode-toggle__dropdown {
  display: none;
  position: relative;
}

.theme-mode-toggle__trigger-label {
  text-transform: capitalize;
}

.theme-mode-toggle__icon {
  width: 0.9rem;
  height: 0.9rem;
  flex-shrink: 0;
}

.theme-mode-toggle__chevron {
  width: 0.85rem;
  height: 0.85rem;
  color: var(--text-muted);
  transition: transform 0.15s ease;
}

.theme-mode-toggle__chevron--open {
  transform: rotate(180deg);
}

.theme-mode-toggle__menu {
  position: absolute;
  top: calc(100% + 0.4rem);
  right: 0;
  z-index: 20;
  min-width: 8.5rem;
  max-width: calc(100vw - 1.5rem);
  margin: 0;
  padding: 0.3rem;
  list-style: none;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-default);
  background-color: var(--color-surface);
  box-shadow: var(--shadow-popover);
}

.theme-mode-toggle__menu-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.45rem 0.6rem;
  border-radius: var(--radius-sm);
  color: var(--text-secondary);
  font-family: var(--font-sans);
  font-size: 0.8125rem;
  font-weight: 500;
  text-transform: capitalize;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

.theme-mode-toggle__menu-item:hover,
.theme-mode-toggle__menu-item--focused {
  background-color: var(--surface-hover);
  color: var(--color-text);
}

.theme-mode-toggle__menu-item--active {
  background-color: var(--color-primary);
  color: var(--color-on-primary);
}

.theme-mode-toggle__menu-item--active:hover,
.theme-mode-toggle__menu-item--active.theme-mode-toggle__menu-item--focused {
  background-color: var(--color-primary);
  color: var(--color-on-primary);
}

@media (max-width: 34rem) {
  .theme-mode-toggle__label {
    position: absolute;
    clip-path: inset(50%);
    overflow: hidden;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    border: 0;
    white-space: nowrap;
  }

  .theme-mode-toggle__segmented {
    display: none;
  }

  .theme-mode-toggle__dropdown {
    display: block;
  }
}
</style>
