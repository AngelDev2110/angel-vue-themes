import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ColorPicker from '../ColorPicker.vue'
import { usePaletteStore } from '../../../stores/paletteStore'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('ColorPicker', () => {
  it('renders the current base color from the store', () => {
    const wrapper = mount(ColorPicker)
    const input = wrapper.get('input[type="color"]')

    expect((input.element as HTMLInputElement).value).toBe('#3366cc')
  })

  it('updates the store base color when a new color is picked', async () => {
    const wrapper = mount(ColorPicker)
    const store = usePaletteStore()

    await wrapper.get('input[type="color"]').setValue('#cc3366')

    expect(store.baseColor).toBe('#cc3366')
  })

  it('updates the store harmony type when the selection changes', async () => {
    const wrapper = mount(ColorPicker)
    const store = usePaletteStore()

    const triadicOption = wrapper
      .findAll('[role="radio"]')
      .find((option) => option.text() === 'triadic')
    await triadicOption?.trigger('click')

    expect(store.harmonyType).toBe('triadic')
  })

  it('defaults the status hue mode selector to "fixed"', () => {
    const wrapper = mount(ColorPicker)

    const fixedOption = wrapper
      .findAll('[role="radio"]')
      .find((option) => option.text() === 'fixed')

    expect(fixedOption?.attributes('aria-checked')).toBe('true')
  })

  it('updates the store status hue mode when the selection changes', async () => {
    const wrapper = mount(ColorPicker)
    const store = usePaletteStore()

    const dynamicOption = wrapper
      .findAll('[role="radio"]')
      .find((option) => option.text() === 'dynamic')
    await dynamicOption?.trigger('click')

    expect(store.statusHueMode).toBe('dynamic')
  })

  it('updates the base color when a valid hex is typed and reverts invalid input on blur', async () => {
    const wrapper = mount(ColorPicker)
    const store = usePaletteStore()
    const hexInput = wrapper.get('#base-color-hex')

    await hexInput.setValue('#1d8a68')
    expect(store.baseColor).toBe('#1d8a68')

    await hexInput.setValue('invalid')
    await hexInput.trigger('blur')
    expect((hexInput.element as HTMLInputElement).value).toBe('#1d8a68')
  })

  it('shows recent colors once the base color changes and restores them on click', async () => {
    const wrapper = mount(ColorPicker)
    const store = usePaletteStore()
    const initialHex = store.baseColor

    store.setBaseColor('#c75138')
    await wrapper.vm.$nextTick()

    const restoreButton = wrapper.get(`[aria-label="Restore recent color ${initialHex}"]`)
    await restoreButton.trigger('click')

    expect(store.baseColor).toBe(initialHex)
  })
})
