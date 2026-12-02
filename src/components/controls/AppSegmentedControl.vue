<script setup lang="ts">
import { ref, type Component } from 'vue'
import { getNextRovingIndex } from '../../helpers/keyboard'

const props = defineProps<{
  options: { value: string; label: string; icon?: Component }[]
  modelValue: string
}>()

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const optionRefs = ref<HTMLButtonElement[]>([])

function onOptionKeydown(event: KeyboardEvent, currentIndex: number) {
  const nextIndex = getNextRovingIndex(event.key, currentIndex, props.options.length)
  if (nextIndex === null) return

  event.preventDefault()
  const nextOption = props.options[nextIndex]
  if (!nextOption) return

  emit('update:modelValue', nextOption.value)
  optionRefs.value[nextIndex]?.focus()
}
</script>

<template>
  <div class="app-segmented-control" role="radiogroup">
    <button
      v-for="(option, index) in options"
      :key="option.value"
      ref="optionRefs"
      type="button"
      role="radio"
      :aria-checked="option.value === modelValue"
      :tabindex="option.value === modelValue ? 0 : -1"
      class="app-segmented-control__option"
      :class="{ 'app-segmented-control__option--active': option.value === modelValue }"
      @click="emit('update:modelValue', option.value)"
      @keydown="onOptionKeydown($event, index)"
    >
      <component
        :is="option.icon"
        v-if="option.icon"
        class="app-segmented-control__icon"
        aria-hidden="true"
      />
      {{ option.label }}
    </button>
  </div>
</template>

<style scoped>
.app-segmented-control {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: calc(var(--radius-sm) + 3px);
  background-color: var(--surface-subtle);
  border: 1px solid var(--border-subtle);
}

.app-segmented-control__option {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  min-height: 1.75rem;
  padding: 0.3rem 0.7rem;
  border: none;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-secondary);
  font-family: var(--font-sans);
  font-size: 0.8rem;
  font-weight: 500;
  line-height: 1;
  text-transform: capitalize;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease,
    box-shadow 0.15s ease;
}

.app-segmented-control__icon {
  width: 0.875rem;
  height: 0.875rem;
  flex-shrink: 0;
}

.app-segmented-control__option:hover {
  color: var(--color-text);
}

.app-segmented-control__option--active {
  background-color: var(--color-primary);
  color: var(--color-on-primary);
  box-shadow: var(--shadow-button);
}

.app-segmented-control__option--active:hover {
  color: var(--color-on-primary);
}
</style>
