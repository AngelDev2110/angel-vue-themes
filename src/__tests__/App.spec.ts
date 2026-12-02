import { describe, it, expect, beforeEach } from 'vitest'

import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import App from '../App.vue'
import { usePaletteStore } from '../stores/paletteStore'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('App', () => {
  it('renders the color picker', () => {
    const wrapper = mount(App)
    expect(wrapper.find('input[type="color"]').exists()).toBe(true)
  })

  it('only renders buttons for roles the current harmony actually generates', async () => {
    const wrapper = mount(App)
    const store = usePaletteStore()

    expect(wrapper.find('.app-button--primary').exists()).toBe(true)
    expect(wrapper.find('.app-button--secondary').exists()).toBe(true)
    expect(wrapper.find('.app-button--tertiary').exists()).toBe(false)

    store.setHarmonyType('monochromatic')
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.app-button--primary').exists()).toBe(true)
    expect(wrapper.find('.app-button--secondary').exists()).toBe(false)
    expect(wrapper.find('.app-button--tertiary').exists()).toBe(false)
  })

  it('moves tab selection and DOM focus on ArrowRight keydown', async () => {
    const wrapper = mount(App, { attachTo: document.body })
    const tabs = wrapper.findAll('[role="tab"]')

    await tabs[0]?.trigger('keydown', { key: 'ArrowRight' })

    expect(tabs[1]?.attributes('aria-selected')).toBe('true')
    expect(document.activeElement).toBe(tabs[1]?.element)

    wrapper.unmount()
  })

  it('includes the dedicated Vision tab with a dichromacy issue badge and switches to its tabpanel', async () => {
    const wrapper = mount(App)
    const tabs = wrapper.findAll('[role="tab"]')

    expect(tabs).toHaveLength(6)

    const visionTab = wrapper.get('#tab-vision')
    expect(visionTab.text()).toContain('Vision')
    const badge = visionTab.get('.inspector__badge--warn')
    expect(badge.attributes('title')).toContain('color-vision')

    await visionTab.trigger('click')

    expect(visionTab.attributes('aria-selected')).toBe('true')
    expect(wrapper.get('#tabpanel-vision').isVisible()).toBe(true)
  })
})
