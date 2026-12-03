<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { onClickOutside } from '@vueuse/core'
import { Check, ChevronDown, Eye } from '@lucide/vue'
import { usePaletteStore } from '../../stores/paletteStore'
import { VISION_MODE_OPTIONS, type VisionSimulationMode } from '../../composables/useColorBlindness'
import AppChipButton from './AppChipButton.vue'

const MENU_MIN_WIDTH_PX = 216
const VIEWPORT_EDGE_MARGIN_PX = 16

const store = usePaletteStore()
const instanceId = useId()
const labelId = `vision-sim-label-${instanceId}`
const valueId = `vision-sim-value-${instanceId}`
const menuId = `vision-sim-menu-${instanceId}`

const isMenuOpen = ref(false)
const alignStart = ref(false)
const activeIndex = ref(0)
const dropdownRef = ref<HTMLElement | null>(null)
const triggerRef = ref<InstanceType<typeof AppChipButton> | null>(null)

function focusTrigger() {
  ;(triggerRef.value?.$el as HTMLElement | undefined)?.focus()
}

defineExpose({ focusTrigger })

const currentOptionIndex = computed(() =>
  Math.max(
    0,
    VISION_MODE_OPTIONS.findIndex((option) => option.value === store.visionSimulation),
  ),
)

const currentOption = computed(() => VISION_MODE_OPTIONS[currentOptionIndex.value]!)
const isSimulating = computed(() => store.visionSimulation !== 'normal')

const activeOptionId = computed(() =>
  isMenuOpen.value
    ? `${menuId}-option-${VISION_MODE_OPTIONS[activeIndex.value]?.value}`
    : undefined,
)

onClickOutside(dropdownRef, () => {
  isMenuOpen.value = false
})

function updateMenuAlignment() {
  const triggerElement = triggerRef.value?.$el as HTMLElement | undefined
  if (!triggerElement) {
    alignStart.value = false
    return
  }

  const triggerRect = triggerElement.getBoundingClientRect()
  alignStart.value =
    triggerRect.right > 0 && triggerRect.right - MENU_MIN_WIDTH_PX < VIEWPORT_EDGE_MARGIN_PX
}

function openMenu() {
  activeIndex.value = currentOptionIndex.value
  updateMenuAlignment()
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

function selectMode(mode: VisionSimulationMode) {
  store.setVisionSimulation(mode)
  closeMenu()
}

function moveActiveOption(delta: number) {
  if (!isMenuOpen.value) {
    openMenu()
    return
  }

  const count = VISION_MODE_OPTIONS.length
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
    activeIndex.value = VISION_MODE_OPTIONS.length - 1
    return
  }

  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    if (isMenuOpen.value) {
      const selected = VISION_MODE_OPTIONS[activeIndex.value]
      if (selected) selectMode(selected.value)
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
  <div ref="dropdownRef" class="vision-control" @focusout="onDropdownFocusout">
    <span :id="labelId" class="visually-hidden">Color vision simulation</span>

    <AppChipButton
      ref="triggerRef"
      variant="background"
      class="vision-control__trigger"
      :class="{ 'vision-control__trigger--active': isSimulating }"
      role="combobox"
      aria-haspopup="listbox"
      :aria-expanded="isMenuOpen"
      :aria-controls="isMenuOpen ? menuId : undefined"
      :aria-activedescendant="activeOptionId"
      :aria-labelledby="`${labelId} ${valueId}`"
      @click="toggleMenu"
      @keydown="onTriggerKeydown"
      @keypress.enter.prevent
      @keyup.space.prevent
    >
      <Eye class="vision-control__icon" aria-hidden="true" />
      <span :id="valueId" class="vision-control__label">{{ currentOption.label }}</span>
      <ChevronDown
        class="vision-control__chevron"
        :class="{ 'vision-control__chevron--open': isMenuOpen }"
        aria-hidden="true"
      />
    </AppChipButton>

    <ul
      v-if="isMenuOpen"
      :id="menuId"
      class="vision-control__menu"
      :class="{ 'vision-control__menu--align-start': alignStart }"
      role="listbox"
      :aria-labelledby="labelId"
      @mousedown.prevent
    >
      <li
        v-for="(option, index) in VISION_MODE_OPTIONS"
        :id="`${menuId}-option-${option.value}`"
        :key="option.value"
        role="option"
        :aria-selected="option.value === store.visionSimulation"
        class="vision-control__item"
        :class="{
          'vision-control__item--active': option.value === store.visionSimulation,
          'vision-control__item--focused': index === activeIndex,
        }"
        @mouseenter="activeIndex = index"
        @click="selectMode(option.value)"
      >
        <div class="vision-control__item-copy">
          <span class="vision-control__item-label">{{ option.label }}</span>
          <span class="vision-control__item-hint">{{ option.hint }}</span>
        </div>
        <Check
          v-if="option.value === store.visionSimulation"
          class="vision-control__check"
          aria-hidden="true"
        />
      </li>
    </ul>
  </div>
</template>

<style scoped>
.vision-control {
  position: relative;
}

.vision-control__trigger {
  min-height: 2.15rem;
}

.vision-control__trigger--active {
  border-color: var(--color-primary);
  background-color: color-mix(in oklab, var(--color-primary) 12%, var(--color-surface));
  color: var(--color-text);
}

.vision-control__icon {
  width: 0.875rem;
  height: 0.875rem;
  flex-shrink: 0;
  color: var(--text-muted);
}

.vision-control__trigger--active .vision-control__icon {
  color: var(--accent-text);
}

.vision-control__label {
  white-space: nowrap;
}

.vision-control__chevron {
  width: 0.82rem;
  height: 0.82rem;
  color: var(--text-muted);
  flex-shrink: 0;
  transition: transform 0.15s ease;
}

.vision-control__chevron--open {
  transform: rotate(180deg);
}

.vision-control__menu {
  position: absolute;
  top: calc(100% + 0.4rem);
  right: 0;
  z-index: 30;
  min-width: 13.5rem;
  max-width: calc(100vw - 2rem);
  margin: 0;
  padding: 0.3rem;
  list-style: none;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-default);
  background-color: var(--color-surface);
  box-shadow: var(--shadow-popover);
}

.vision-control__menu--align-start {
  left: 0;
  right: auto;
}

.vision-control__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.45rem 0.6rem;
  border-radius: var(--radius-sm);
  color: var(--text-secondary);
  font-family: var(--font-sans);
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

.vision-control__item:hover,
.vision-control__item--focused {
  background-color: var(--surface-hover);
  color: var(--color-text);
}

.vision-control__item--active {
  background-color: var(--color-primary);
  color: var(--color-on-primary);
}

.vision-control__item--active:hover,
.vision-control__item--active.vision-control__item--focused {
  background-color: var(--color-primary);
  color: var(--color-on-primary);
}

.vision-control__item-copy {
  display: flex;
  flex-direction: column;
  gap: 0.05rem;
  min-width: 0;
}

.vision-control__item-label {
  font-size: 0.8rem;
  font-weight: 500;
  line-height: 1.25;
}

.vision-control__item-hint {
  font-family: var(--font-mono);
  font-size: 0.67rem;
  color: var(--text-muted);
}

.vision-control__item--active .vision-control__item-hint {
  color: color-mix(in oklab, var(--color-on-primary) 78%, transparent);
}

.vision-control__check {
  width: 0.85rem;
  height: 0.85rem;
  flex-shrink: 0;
}
</style>
