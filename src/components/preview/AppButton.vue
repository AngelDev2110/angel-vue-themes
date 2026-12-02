<script setup lang="ts">
export type AppButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'ghost'

withDefaults(defineProps<{ variant?: AppButtonVariant }>(), {
  variant: 'primary',
})
</script>

<template>
  <button type="button" class="app-button" :class="`app-button--${variant}`">
    <slot />
  </button>
</template>

<style scoped>
.app-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  min-height: var(--control-height-md);
  padding: 0.5rem 1.15rem;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  font-family: var(--font-sans);
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1;
  letter-spacing: -0.005em;
  cursor: pointer;
  user-select: none;
  box-shadow: var(--shadow-button);
  transition:
    background-color 0.18s ease,
    border-color 0.18s ease,
    color 0.18s ease,
    box-shadow 0.15s ease,
    transform 0.1s ease;
}

.app-button:hover {
  box-shadow: var(--shadow-button-hover);
  transform: translateY(-1px);
}

.app-button:active {
  box-shadow: var(--shadow-button);
  transform: translateY(0);
}

.app-button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
  box-shadow: none;
  transform: none;
}

.app-button--primary {
  background-color: var(--color-primary);
  color: var(--color-on-primary);
}

.app-button--primary:hover {
  background-color: color-mix(in oklch, var(--color-primary) 88%, var(--color-on-primary));
}

.app-button--secondary {
  background-color: var(--color-secondary, var(--color-surface));
  color: var(--color-on-secondary, var(--color-text));
}

.app-button--secondary:hover {
  background-color: color-mix(
    in oklch,
    var(--color-secondary, var(--color-surface)) 88%,
    var(--color-on-secondary, var(--color-text))
  );
}

.app-button--tertiary {
  background-color: var(--color-tertiary, var(--color-surface));
  color: var(--color-on-tertiary, var(--color-text));
}

.app-button--tertiary:hover {
  background-color: color-mix(
    in oklch,
    var(--color-tertiary, var(--color-surface)) 88%,
    var(--color-on-tertiary, var(--color-text))
  );
}

.app-button--ghost {
  background-color: transparent;
  border-color: var(--border-control);
  color: var(--color-text);
  box-shadow: none;
}

.app-button--ghost:hover {
  background-color: var(--surface-hover);
  border-color: var(--border-strong);
  box-shadow: none;
  transform: none;
}
</style>
