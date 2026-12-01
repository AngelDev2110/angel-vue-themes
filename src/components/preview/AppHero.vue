<template>
  <section class="app-hero">
    <h2 class="app-hero__title"><slot name="title" /></h2>
    <p class="app-hero__subtitle"><slot /></p>
    <div v-if="$slots.actions" class="app-hero__actions"><slot name="actions" /></div>
  </section>
</template>

<style scoped>
.app-hero {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  text-align: left;
  gap: 0.85rem;
  padding: 2rem 1.75rem 1.75rem;
}

.app-hero__title {
  margin: 0;
  font-family: var(--font-sans);
  font-size: clamp(1.6rem, 2.6vw, 2.15rem);
  font-weight: 600;
  line-height: 1.12;
  letter-spacing: -0.03em;
  max-width: 26ch;
  color: var(--color-text);
}

.app-hero__subtitle {
  margin: 0;
  max-width: 48ch;
  font-size: 0.9375rem;
  line-height: 1.55;
  color: var(--text-secondary);
  transition: color 0.2s ease;
}

.app-hero__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem;
  margin-top: 0.35rem;
}
</style>
