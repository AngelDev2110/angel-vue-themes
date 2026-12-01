<template>
  <header class="app-navbar">
    <div class="app-navbar__inner">
      <div class="app-navbar__brand">
        <svg
          viewBox="0 0 32 32"
          fill="none"
          class="app-navbar__brand-mark"
          aria-hidden="true"
        >
          <rect
            x="0.75"
            y="0.75"
            width="30.5"
            height="30.5"
            rx="7.5"
            class="app-navbar__mark-frame"
          />
          <path
            d="M 8.57 20.12 A 8.5 8.5 0 0 1 20.12 8.57"
            class="app-navbar__mark-arc app-navbar__mark-arc--primary"
          />
          <path
            d="M 23.43 11.88 A 8.5 8.5 0 0 1 11.88 23.43"
            class="app-navbar__mark-arc app-navbar__mark-arc--accent"
          />
          <rect
            x="13.75"
            y="13.75"
            width="4.5"
            height="4.5"
            rx="1"
            transform="rotate(45 16 16)"
            class="app-navbar__mark-core"
          />
        </svg>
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
  width: 1.55rem;
  height: 1.55rem;
  flex-shrink: 0;
  display: block;
}

.app-navbar__mark-frame {
  fill: var(--color-background);
  stroke: var(--border-default);
  stroke-width: 1.25;
  transition:
    fill 0.2s ease,
    stroke 0.2s ease;
}

.app-navbar__mark-arc {
  stroke-width: 3.6;
  stroke-linecap: round;
  transition: stroke 0.2s ease;
}

.app-navbar__mark-arc--primary {
  stroke: var(--color-primary);
}

.app-navbar__mark-arc--accent {
  stroke: var(--color-secondary, var(--color-primary-3, var(--color-primary)));
}

.app-navbar__mark-core {
  fill: var(--color-text);
  transition: fill 0.2s ease;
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
