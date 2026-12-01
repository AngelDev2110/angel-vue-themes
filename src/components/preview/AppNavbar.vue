<template>
  <header class="app-navbar">
    <div class="app-navbar__inner">
      <div class="app-navbar__brand">
        <span class="app-navbar__brand-mark" aria-hidden="true">
          <span class="app-navbar__brand-swatch app-navbar__brand-swatch--primary" />
          <span class="app-navbar__brand-swatch app-navbar__brand-swatch--accent" />
        </span>
        <slot name="brand" />
      </div>
      <nav class="app-navbar__actions">
        <slot />
      </nav>
    </div>
  </header>
</template>

<style scoped>
.app-navbar {
  position: sticky;
  top: 0;
  z-index: 100;
  background-color: var(--navbar-bg);
  backdrop-filter: blur(12px);
  color: var(--color-text);
  border-bottom: 1px solid var(--border-subtle);
  transition:
    background-color 0.2s ease,
    color 0.2s ease,
    border-color 0.2s ease;
}

.app-navbar__inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  max-width: 104rem;
  margin: 0 auto;
  padding: 0.7rem 1.5rem;
}

.app-navbar__brand {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  font-family: var(--font-sans);
  font-size: 0.95rem;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.app-navbar__brand-mark {
  display: inline-flex;
  align-items: center;
  width: 1.25rem;
  height: 1.25rem;
  padding: 2px;
  border-radius: var(--radius-xs);
  border: 1px solid var(--border-default);
  background-color: var(--color-background);
  overflow: hidden;
  gap: 1px;
}

.app-navbar__brand-swatch {
  flex: 1;
  height: 100%;
  border-radius: 2px;
  transition: background-color 0.2s ease;
}

.app-navbar__brand-swatch--primary {
  background-color: var(--color-primary);
}

.app-navbar__brand-swatch--accent {
  background-color: var(--color-secondary, var(--color-primary-3, var(--color-primary)));
}

.app-navbar__actions {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

@media (min-width: 80rem) {
  .app-navbar__inner {
    padding: 0.7rem 2rem;
  }
}
</style>
