import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import LivePreviewStage from '../LivePreviewStage.vue'
import { usePaletteStore } from '../../../stores/paletteStore'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('LivePreviewStage', () => {
  it('renders the workspace preview by default and switches to editorial view', async () => {
    const wrapper = mount(LivePreviewStage)

    expect(wrapper.find('.preview-workspace').exists()).toBe(true)
    expect(wrapper.find('.preview-editorial').exists()).toBe(false)

    const editorialOption = wrapper
      .findAll('[role="radio"]')
      .find((option) => option.text() === 'editorial')
    await editorialOption?.trigger('click')

    expect(wrapper.find('.preview-workspace').exists()).toBe(false)
    expect(wrapper.find('.preview-editorial').exists()).toBe(true)
  })

  it('displays the five-step tonal ramp when monochromatic harmony is active', async () => {
    const store = usePaletteStore()
    const wrapper = mount(LivePreviewStage)

    store.setHarmonyType('monochromatic')
    await wrapper.vm.$nextTick()

    expect(wrapper.findAll('.role-ramp__item')).toHaveLength(5)
  })

  it('applies simulated CSS variables, shows a resettable banner, and returns focus to the vision control on reset', async () => {
    const store = usePaletteStore()
    const wrapper = mount(LivePreviewStage, { attachTo: document.body })

    expect(wrapper.find('.stage-frame__sim-banner').exists()).toBe(false)
    expect(wrapper.get('.stage-frame__canvas').classes()).not.toContain(
      'stage-frame__canvas--simulated',
    )

    store.setVisionSimulation('protanopia')
    await wrapper.vm.$nextTick()

    const banner = wrapper.get('.stage-frame__sim-banner')
    expect(banner.text()).toContain('Protanopia')

    const canvas = wrapper.get('.stage-frame__canvas')
    expect(canvas.classes()).toContain('stage-frame__canvas--simulated')
    expect(canvas.attributes('style')).toContain(
      `--color-error: ${store.simulatedThemeVariables.error}`,
    )

    await banner.get('button').trigger('click')
    await wrapper.vm.$nextTick()

    expect(store.visionSimulation).toBe('normal')
    expect(wrapper.find('.stage-frame__sim-banner').exists()).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('.vision-control__trigger').element)

    wrapper.unmount()
  })
})
