<script setup lang="ts">
import { computed } from 'vue'
import { CircleCheck, TriangleAlert, CircleX, Info, type LucideIcon } from '@lucide/vue'

export type AppAlertVariant = 'success' | 'warning' | 'error' | 'info'

const props = withDefaults(defineProps<{ variant?: AppAlertVariant; live?: boolean }>(), {
  variant: 'info',
  live: true,
})

const ICON_BY_VARIANT: Record<AppAlertVariant, LucideIcon> = {
  success: CircleCheck,
  warning: TriangleAlert,
  error: CircleX,
  info: Info,
}

const icon = computed(() => ICON_BY_VARIANT[props.variant])
</script>

<template>
  <div class="app-alert" :class="`app-alert--${variant}`" :role="live ? 'alert' : undefined">
    <component :is="icon" class="app-alert__icon" aria-hidden="true" />

    <div class="app-alert__body">
      <p v-if="$slots.title" class="app-alert__title"><slot name="title" /></p>
      <div class="app-alert__message"><slot /></div>
    </div>
  </div>
</template>

<style scoped>
.app-alert {
  --alert-tone: var(--color-info);
  display: flex;
  align-items: flex-start;
  gap: 0.7rem;
  padding: 0.8rem 0.95rem;
  border-radius: var(--radius-md);
  border: 1px solid color-mix(in oklch, var(--alert-tone) var(--status-border-weight), transparent);
  background-color: color-mix(
    in oklch,
    var(--alert-tone) var(--status-bg-weight),
    var(--color-surface)
  );
  color: var(--color-text);
  font-size: 0.84rem;
  line-height: 1.45;
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease;
}

.app-alert__icon {
  width: 1.05rem;
  height: 1.05rem;
  flex-shrink: 0;
  margin-top: 0.12rem;
  color: color-mix(in oklch, var(--alert-tone) var(--status-text-weight), var(--color-text));
}

.app-alert__body {
  min-width: 0;
}

.app-alert__title {
  margin: 0 0 0.15rem;
  font-family: var(--font-sans);
  font-weight: 600;
  font-size: 0.84rem;
  letter-spacing: -0.01em;
  color: var(--color-text);
}

.app-alert__message {
  color: var(--text-secondary);
}

.app-alert--success {
  --alert-tone: var(--color-success);
}

.app-alert--warning {
  --alert-tone: var(--color-warning);
}

.app-alert--error {
  --alert-tone: var(--color-error);
}

.app-alert--info {
  --alert-tone: var(--color-info);
}
</style>
