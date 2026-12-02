<script setup lang="ts">
withDefaults(
  defineProps<{
    id: string
    label?: string
    labelHidden?: boolean
    type?: string
    placeholder?: string
    autocomplete?: string
  }>(),
  {
    labelHidden: false,
    type: 'text',
  },
)

const model = defineModel<string>({ default: '' })
</script>

<template>
  <div class="app-input">
    <label
      v-if="label"
      :for="id"
      class="app-input__label"
      :class="{ 'visually-hidden': labelHidden }"
    >
      {{ label }}
    </label>
    <input
      :id="id"
      v-model="model"
      :type="type"
      :placeholder="placeholder"
      :autocomplete="autocomplete"
      class="app-input__field"
    />
  </div>
</template>

<style scoped>
.app-input {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.app-input__label {
  font-family: var(--font-sans);
  font-size: 0.8rem;
  font-weight: 500;
  color: var(--text-secondary);
}

.app-input__field {
  height: var(--control-height-md);
  padding: 0 0.85rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-control);
  background-color: var(--color-surface);
  color: var(--color-text);
  font-family: var(--font-sans);
  font-size: 0.875rem;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease,
    background-color 0.2s ease,
    color 0.2s ease;
}

.app-input__field::placeholder {
  color: var(--text-muted);
}

.app-input__field:hover {
  border-color: var(--border-strong);
}

.app-input__field:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 1px;
  border-color: var(--focus-ring);
  box-shadow: 0 0 0 3px color-mix(in oklab, var(--focus-ring) 20%, transparent);
}
</style>
