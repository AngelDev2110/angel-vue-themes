<template>
  <footer class="app-footer">
    <div class="app-footer__inner">
      <slot />
    </div>
  </footer>
</template>

<style scoped>
.app-footer {
  background-color: var(--color-surface);
  color: var(--text-secondary);
  border-top: 1px solid var(--border-subtle);
  font-family: var(--font-sans);
  font-size: 0.8rem;
  transition:
    background-color 0.2s ease,
    color 0.2s ease,
    border-color 0.2s ease;
}

.app-footer__inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem 1.5rem;
  max-width: 104rem;
  margin: 0 auto;
  padding: 1.15rem 1.5rem;
}

@media (min-width: 80rem) {
  .app-footer__inner {
    padding: 1.15rem 2rem;
  }
}
</style>
