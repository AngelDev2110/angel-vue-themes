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

    const cvdSafeOption = wrapper
      .findAll('[role="radio"]')
      .find((option) => option.text() === 'CVD-safe')
    await cvdSafeOption?.trigger('click')

    expect(store.statusHueMode).toBe('accessible')
  })

  it('updates the base color when a valid hex is typed and reverts invalid input on blur', async () => {
    const wrapper = mount(ColorPicker)
    const store = usePaletteStore()
    const hexInput = wrapper.get('#base-color-hex')

    await hexInput.setValue('#1d8a68')
    expect(store.baseColor).toBe('#1d8a68')

    await hexInput.setValue('invalid')
    expect(hexInput.attributes('aria-invalid')).toBe('true')
    await hexInput.trigger('blur')
    expect((hexInput.element as HTMLInputElement).value).toBe('#1d8a68')
    expect(wrapper.get('#base-color-hex-feedback').text()).toContain('reverted to #1d8a68')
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
    expect(store.history).toEqual(['#c75138'])
  })

  it('caps recent swatches at 6 and avoids flooding history during color input drags', async () => {
    const wrapper = mount(ColorPicker)
    const store = usePaletteStore()
    const colorInput = wrapper.get('input[type="color"]')

    ;(colorInput.element as HTMLInputElement).value = '#aa1111'
    await colorInput.trigger('input')
    ;(colorInput.element as HTMLInputElement).value = '#aa2222'
    await colorInput.trigger('input')
    ;(colorInput.element as HTMLInputElement).value = '#aa3333'
    await colorInput.trigger('input')
    await colorInput.trigger('change')

    expect(store.baseColor).toBe('#aa3333')
    expect(store.history).toEqual(['#3366cc'])

    for (const hex of ['#111111', '#222222', '#333333', '#444444', '#555555', '#666666', '#777777']) {
      store.setBaseColor(hex)
    }
    await wrapper.vm.$nextTick()

    const recentButtons = wrapper.findAll('[aria-label^="Restore recent color "]')
    expect(recentButtons).toHaveLength(6)
  })

  it('lets users type and backspace 6-digit hex values without premature 3-digit expansion', async () => {
    const wrapper = mount(ColorPicker)
    const store = usePaletteStore()
    const hexInput = wrapper.get('#base-color-hex')

    for (const partial of ['#', '#1', '#12', '#123', '#1234', '#12345']) {
      await hexInput.setValue(partial)
      expect((hexInput.element as HTMLInputElement).value).toBe(partial)
      expect(store.baseColor).toBe('#3366cc')
    }

    await hexInput.setValue('#123456')
    expect(store.baseColor).toBe('#123456')

    for (const partial of ['#12345', '#1234', '#123', '#12', '#1']) {
      await hexInput.setValue(partial)
      expect((hexInput.element as HTMLInputElement).value).toBe(partial)
    }

    await hexInput.setValue('#0f8')
    await hexInput.trigger('keydown.enter')
    expect(store.baseColor).toBe('#00ff88')
    expect((hexInput.element as HTMLInputElement).value).toBe('#00ff88')

    await hexInput.setValue(' #1d8a68 ')
    expect(store.baseColor).toBe('#1d8a68')
  })
})
