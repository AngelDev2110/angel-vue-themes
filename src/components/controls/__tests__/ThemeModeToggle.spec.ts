import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ThemeModeToggle from '../ThemeModeToggle.vue'
import { usePaletteStore } from '../../../stores/paletteStore'

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})

describe('ThemeModeToggle', () => {
  it('marks the current theme mode preference as checked', async () => {
    const wrapper = mount(ThemeModeToggle)
    const store = usePaletteStore()
    store.setThemeMode('light')
    await wrapper.vm.$nextTick()

    const lightOption = wrapper
      .findAll('[role="radio"]')
      .find((option) => option.text() === 'light')

    expect(lightOption?.attributes('aria-checked')).toBe('true')
  })

  it('marks "auto" as checked by default without resolving to a concrete mode', () => {
    const wrapper = mount(ThemeModeToggle)
    const autoOption = wrapper.findAll('[role="radio"]').find((option) => option.text() === 'auto')

    expect(autoOption?.attributes('aria-checked')).toBe('true')
  })

  it('updates the store theme mode when a different option is picked', async () => {
    const wrapper = mount(ThemeModeToggle)
    const store = usePaletteStore()

    const darkOption = wrapper.findAll('[role="radio"]').find((option) => option.text() === 'dark')
    await darkOption?.trigger('click')

    expect(store.themeModePreference).toBe('dark')
  })

  it('opens the dropdown menu when the trigger is clicked', async () => {
    const wrapper = mount(ThemeModeToggle, { attachTo: document.body })

    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)

    await wrapper.find('.theme-mode-toggle__trigger').trigger('click')

    expect(wrapper.find('[role="listbox"]').exists()).toBe(true)

    wrapper.unmount()
  })

  it('updates the store and closes the menu when a dropdown option is picked', async () => {
    const wrapper = mount(ThemeModeToggle, { attachTo: document.body })
    const store = usePaletteStore()

    await wrapper.find('.theme-mode-toggle__trigger').trigger('click')
    const darkOption = wrapper.findAll('[role="option"]').find((option) => option.text() === 'dark')
    await darkOption?.trigger('click')

    expect(store.themeModePreference).toBe('dark')
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)

    wrapper.unmount()
  })

  it('closes the dropdown menu when Escape is pressed', async () => {
    const wrapper = mount(ThemeModeToggle, { attachTo: document.body })
    const trigger = wrapper.find('.theme-mode-toggle__trigger')

    await trigger.trigger('click')
    expect(wrapper.find('[role="listbox"]').exists()).toBe(true)

    await trigger.trigger('keydown.esc')
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)

    await trigger.trigger('click')
    expect(wrapper.find('[role="listbox"]').exists()).toBe(true)
    await trigger.trigger('keydown', { key: 'Tab' })
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)

    wrapper.unmount()
  })

  it('links the trigger to the open menu via aria-controls', async () => {
    const wrapper = mount(ThemeModeToggle, { attachTo: document.body })
    const trigger = wrapper.find('.theme-mode-toggle__trigger')

    expect(trigger.attributes('aria-controls')).toBeUndefined()

    await trigger.trigger('click')

    const menu = wrapper.find('[role="listbox"]')
    expect(trigger.attributes('aria-controls')).toBe(menu.attributes('id'))

    wrapper.unmount()
  })

  it('closes the dropdown menu when clicking outside', async () => {
    const outside = document.createElement('div')
    document.body.appendChild(outside)
    const wrapper = mount(ThemeModeToggle, { attachTo: document.body })

    await wrapper.find('.theme-mode-toggle__trigger').trigger('click')
    expect(wrapper.find('[role="listbox"]').exists()).toBe(true)

    await new Promise((resolve) => setTimeout(resolve, 0))
    outside.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await wrapper.vm.$nextTick()

    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)

    wrapper.unmount()
    outside.remove()
  })

  it('navigates and selects a mode using ArrowDown and Enter on the dropdown trigger', async () => {
    const wrapper = mount(ThemeModeToggle, { attachTo: document.body })
    const store = usePaletteStore()
    store.setThemeMode('light')
    await wrapper.vm.$nextTick()

    const trigger = wrapper.get('.theme-mode-toggle__trigger')
    await trigger.trigger('keydown', { key: 'ArrowDown' })
    await trigger.trigger('keydown', { key: 'ArrowDown' })
    await trigger.trigger('keydown', { key: 'Enter' })

    const enterKeypress = new KeyboardEvent('keypress', {
      key: 'Enter',
      bubbles: true,
      cancelable: true,
    })
    trigger.element.dispatchEvent(enterKeypress)
    expect(enterKeypress.defaultPrevented).toBe(true)

    expect(store.themeModePreference).toBe('dark')
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)

    wrapper.unmount()
  })

  it('prevents mousedown blur on dropdown options and supports Home and End keys', async () => {
    const wrapper = mount(ThemeModeToggle, { attachTo: document.body })
    const store = usePaletteStore()
    const trigger = wrapper.get('.theme-mode-toggle__trigger')

    ;(trigger.element as HTMLElement).focus()
    await trigger.trigger('click')

    const lightOption = wrapper
      .findAll('[role="option"]')
      .find((option) => option.text() === 'light')
    expect(lightOption).toBeTruthy()

    const mousedownEvent = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    lightOption!.element.dispatchEvent(mousedownEvent)
    expect(mousedownEvent.defaultPrevented).toBe(true)

    await lightOption!.trigger('click')
    expect(store.themeModePreference).toBe('light')

    await trigger.trigger('click')
    await trigger.trigger('keydown', { key: 'End' })
    await trigger.trigger('keydown', { key: 'Enter' })
    expect(store.themeModePreference).toBe('auto')

    await trigger.trigger('click')
    await trigger.trigger('keydown', { key: 'Home' })
    await trigger.trigger('keydown', { key: 'Enter' })
    expect(store.themeModePreference).toBe('light')

    wrapper.unmount()
  })
})
