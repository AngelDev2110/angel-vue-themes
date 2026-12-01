<template>
  <div class="app-card">
    <h3 v-if="$slots.title" class="app-card__title"><slot name="title" /></h3>
    <div class="app-card__body"><slot /></div>
  </div>
</template>

<style scoped>
.app-card {
  background-color: var(--color-surface);
  color: var(--color-text);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  padding: 1.25rem;
  box-shadow: var(--shadow-card);
  transition:
    background-color 0.2s ease,
    color 0.2s ease,
    border-color 0.2s ease;
}

.app-card__title {
  margin: 0 0 0.4rem;
  font-family: var(--font-sans);
  font-size: 0.95rem;
  font-weight: 600;
  letter-spacing: -0.015em;
  line-height: 1.3;
}

.app-card__body {
  font-size: 0.875rem;
  line-height: 1.55;
  color: var(--text-secondary);
}
</style>
