import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import VisionSimulatorControl from '../VisionSimulatorControl.vue'
import { usePaletteStore } from '../../../stores/paletteStore'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('VisionSimulatorControl', () => {
  it('shows Normal vision by default with the listbox closed', () => {
    const wrapper = mount(VisionSimulatorControl)

    expect(wrapper.find('.vision-control__label').text()).toBe('Normal vision')
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
  })

  it('opens the listbox with all five vision modes and updates the store on click', async () => {
    const wrapper = mount(VisionSimulatorControl, { attachTo: document.body })
    const store = usePaletteStore()

    await wrapper.find('.vision-control__trigger').trigger('click')

    const options = wrapper.findAll('[role="option"]')
    expect(options).toHaveLength(5)

    const deutanOption = options.find((option) => option.text().includes('Deuteranopia'))
    await deutanOption?.trigger('click')

    expect(store.visionSimulation).toBe('deuteranopia')
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
    expect(wrapper.find('.vision-control__label').text()).toBe('Deuteranopia')

    wrapper.unmount()
  })

  it('supports keyboard navigation with ArrowDown, End, Enter, and Escape', async () => {
    const wrapper = mount(VisionSimulatorControl, { attachTo: document.body })
    const store = usePaletteStore()
    const trigger = wrapper.get('.vision-control__trigger')

    await trigger.trigger('keydown', { key: 'ArrowDown' })
    expect(wrapper.find('[role="listbox"]').exists()).toBe(true)

    await trigger.trigger('keydown', { key: 'ArrowDown' })
    await trigger.trigger('keydown', { key: 'Enter' })

    const enterKeypress = new KeyboardEvent('keypress', {
      key: 'Enter',
      bubbles: true,
      cancelable: true,
    })
    trigger.element.dispatchEvent(enterKeypress)
    expect(enterKeypress.defaultPrevented).toBe(true)

    expect(store.visionSimulation).toBe('protanopia')
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)

    await trigger.trigger('click')
    await trigger.trigger('keydown', { key: 'End' })
    await trigger.trigger('keydown', { key: 'Enter' })
    expect(store.visionSimulation).toBe('achromatopsia')

    await trigger.trigger('click')
    await trigger.trigger('keydown.esc')
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)

    await trigger.trigger('click')
    expect(wrapper.find('[role="listbox"]').exists()).toBe(true)
    await trigger.trigger('keydown', { key: 'Tab' })
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)

    wrapper.unmount()
  })

  it('closes when clicking outside', async () => {
    const outside = document.createElement('div')
    document.body.appendChild(outside)
    const wrapper = mount(VisionSimulatorControl, { attachTo: document.body })

    await wrapper.find('.vision-control__trigger').trigger('click')
    expect(wrapper.find('[role="listbox"]').exists()).toBe(true)

    await new Promise((resolve) => setTimeout(resolve, 0))
    outside.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await wrapper.vm.$nextTick()

    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)

    wrapper.unmount()
    outside.remove()
  })

  it('prevents mousedown blur on options so mouse selection works without focusout closing the menu', async () => {
    const wrapper = mount(VisionSimulatorControl, { attachTo: document.body })
    const store = usePaletteStore()
    const trigger = wrapper.get('.vision-control__trigger')

    ;(trigger.element as HTMLElement).focus()
    await trigger.trigger('click')

    const deutanOption = wrapper
      .findAll('[role="option"]')
      .find((option) => option.text().includes('Deuteranopia'))
    expect(deutanOption).toBeTruthy()

    const mousedownEvent = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    deutanOption!.element.dispatchEvent(mousedownEvent)
    expect(mousedownEvent.defaultPrevented).toBe(true)

    await deutanOption!.trigger('click')
    expect(store.visionSimulation).toBe('deuteranopia')
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)

    wrapper.unmount()
  })

  it('aligns the menu to the start edge when right alignment would overflow the left viewport boundary', async () => {
    const wrapper = mount(VisionSimulatorControl, { attachTo: document.body })
    const trigger = wrapper.get('.vision-control__trigger')

    const rectSpy = vi.spyOn(trigger.element, 'getBoundingClientRect').mockReturnValue({
      x: 24,
      y: 120,
      top: 120,
      left: 24,
      right: 160,
      bottom: 154,
      width: 136,
      height: 34,
      toJSON: () => ({}),
    })

    await trigger.trigger('click')

    expect(wrapper.get('[role="listbox"]').classes()).toContain('vision-control__menu--align-start')

    rectSpy.mockRestore()
    wrapper.unmount()
  })
})
