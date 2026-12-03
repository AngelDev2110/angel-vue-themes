<script setup lang="ts">
export type AppChipButtonVariant = 'surface' | 'background' | 'ghost'

withDefaults(
  defineProps<{
    variant?: AppChipButtonVariant
    tag?: 'button' | 'label'
  }>(),
  { variant: 'surface', tag: 'button' },
)
</script>

<template>
  <component
    :is="tag"
    :type="tag === 'button' ? 'button' : undefined"
    class="app-chip-button"
    :class="`app-chip-button--${variant}`"
  >
    <slot />
  </component>
</template>

<style scoped>
.app-chip-button {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  min-height: var(--control-height-sm);
  padding: 0.35rem 0.7rem;
  border-radius: var(--radius-sm);
  font-family: var(--font-sans);
  font-size: 0.8125rem;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  user-select: none;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
}

.app-chip-button:has(:focus-visible) {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}

.app-chip-button:disabled {
  cursor: default;
  opacity: 0.6;
}

.app-chip-button--surface,
.app-chip-button--background {
  border: 1px solid var(--border-control);
  color: var(--color-text);
}

.app-chip-button--surface:hover:not(:disabled),
.app-chip-button--background:hover:not(:disabled) {
  border-color: var(--border-strong);
  background-color: var(--surface-hover);
}

.app-chip-button--surface {
  background-color: var(--color-surface);
}

.app-chip-button--background {
  background-color: var(--color-background);
}

.app-chip-button--ghost {
  min-height: 1.75rem;
  padding: 0.25rem 0.55rem;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-secondary);
  font-size: 0.75rem;
}

.app-chip-button--ghost:hover:not(:disabled) {
  background-color: var(--surface-hover);
  border-color: var(--border-subtle);
  color: var(--color-text);
}
</style>
