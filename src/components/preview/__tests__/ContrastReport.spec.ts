import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ContrastReport from '../ContrastReport.vue'
import { usePaletteStore } from '../../../stores/paletteStore'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('ContrastReport', () => {
  it('renders one check per brand/status role plus the two neutral checks', () => {
    const store = usePaletteStore()
    const wrapper = mount(ContrastReport)

    const expectedRoleCount = Object.keys({
      ...store.semanticPalette,
      ...store.statusPalette,
    }).length

    expect(wrapper.findAll('.contrast-check')).toHaveLength(expectedRoleCount + 2)
  })

  it('adds more checks when the harmony generates more roles', async () => {
    const store = usePaletteStore()
    const wrapper = mount(ContrastReport)
    const initialCount = wrapper.findAll('.contrast-check').length

    store.setHarmonyType('triadic')
    await wrapper.vm.$nextTick()

    expect(wrapper.findAll('.contrast-check').length).toBeGreaterThan(initialCount)
  })

  it('formats each ratio as one decimal place followed by ":1"', () => {
    const wrapper = mount(ContrastReport)
    const ratios = wrapper.findAll('.contrast-check__ratio').map((node) => node.text())

    ratios.forEach((ratio) => expect(ratio).toMatch(/^\d+(\.\d)?:1$/))
  })

  it('grades body text as AAA, since the neutral scale keeps background and text far apart', () => {
    const wrapper = mount(ContrastReport)
    const bodyTextCheck = wrapper
      .findAll('.contrast-check')
      .find((node) => node.find('.contrast-check__label').text() === 'Body text')

    expect(bodyTextCheck?.find('.contrast-check__level').text()).toBe('AAA')
    expect(bodyTextCheck?.find('.contrast-check__level').classes()).toContain(
      'contrast-check__level--pass',
    )
  })

  it('explains the methodology in a collapsed-by-default disclosure', () => {
    const wrapper = mount(ContrastReport)
    const details = wrapper.find('.contrast-methodology')

    expect(details.exists()).toBe(true)
    expect(details.attributes('open')).toBeUndefined()
    expect(details.find('.contrast-methodology__summary').text()).toBe('How is this calculated?')
  })

  it('names the WCAG standard and its normal-text thresholds in the methodology text', () => {
    const wrapper = mount(ContrastReport)
    const body = wrapper.find('.contrast-methodology__body').text()

    expect(body).toContain('WCAG 2.x')
    expect(body).toContain('1.4.3')
    expect(body).toContain('1.4.6')
    expect(body).toContain('4.5:1')
    expect(body).toContain('7:1')
  })

  it('lists the current role labels in the "what\'s compared" text, updating with the harmony', async () => {
    const store = usePaletteStore()
    const wrapper = mount(ContrastReport)

    expect(wrapper.find('.contrast-methodology__body').text()).toContain('Primary, Secondary')

    store.setHarmonyType('triadic')
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.contrast-methodology__body').text()).toContain(
      'Primary, Secondary, Tertiary',
    )
  })

  function findCheck(wrapper: ReturnType<typeof mount>, label: string) {
    const check = wrapper
      .findAll('.contrast-check')
      .find((node) => node.find('.contrast-check__label').text() === label)
    if (!check) throw new Error(`Expected a "${label}" contrast check`)

    return check
  }

  it('hides the color popover by default', () => {
    const wrapper = mount(ContrastReport)

    expect(wrapper.find('.contrast-check__popover').exists()).toBe(false)
  })

  it('shows the compared text and background colors when a check is clicked', async () => {
    const store = usePaletteStore()
    const wrapper = mount(ContrastReport)
    const primaryCheck = findCheck(wrapper, 'Primary')

    await primaryCheck.find('.contrast-check__trigger').trigger('click')

    const popoverText = primaryCheck.find('.contrast-check__popover').text()
    expect(popoverText).toContain(store.onColorPalette['on-primary'])
    expect(popoverText).toContain(store.semanticPalette.primary)
  })

  it('closes the popover when its trigger is clicked again', async () => {
    const wrapper = mount(ContrastReport)
    const trigger = findCheck(wrapper, 'Primary').find('.contrast-check__trigger')

    await trigger.trigger('click')
    expect(wrapper.find('.contrast-check__popover').exists()).toBe(true)

    await trigger.trigger('click')
    expect(wrapper.find('.contrast-check__popover').exists()).toBe(false)
  })

  it('keeps only one popover open at a time', async () => {
    const wrapper = mount(ContrastReport)
    const primaryCheck = findCheck(wrapper, 'Primary')
    const secondaryCheck = findCheck(wrapper, 'Secondary')

    await primaryCheck.find('.contrast-check__trigger').trigger('click')
    await secondaryCheck.find('.contrast-check__trigger').trigger('click')

    expect(primaryCheck.find('.contrast-check__popover').exists()).toBe(false)
    expect(secondaryCheck.find('.contrast-check__popover').exists()).toBe(true)
  })

  it('closes the popover when Escape is pressed', async () => {
    const wrapper = mount(ContrastReport)
    const trigger = findCheck(wrapper, 'Primary').find('.contrast-check__trigger')

    await trigger.trigger('click')
    expect(wrapper.find('.contrast-check__popover').exists()).toBe(true)

    await trigger.trigger('keydown.esc')
    expect(wrapper.find('.contrast-check__popover').exists()).toBe(false)
  })

  it('links the trigger to the open popover via aria-controls', async () => {
    const wrapper = mount(ContrastReport)
    const primaryCheck = findCheck(wrapper, 'Primary')
    const trigger = primaryCheck.find('.contrast-check__trigger')

    expect(trigger.attributes('aria-controls')).toBeUndefined()

    await trigger.trigger('click')

    const popover = primaryCheck.find('.contrast-check__popover')
    expect(trigger.attributes('aria-controls')).toBe(popover.attributes('id'))
  })

  it('shows simulated contrast ratios, a simulation banner, normal-vision baseline, and restores focus on reset', async () => {
    const store = usePaletteStore()
    const wrapper = mount(ContrastReport, { attachTo: document.body })

    expect(wrapper.find('.contrast-report__sim-bar').exists()).toBe(false)

    store.setVisionSimulation('protanopia')
    await wrapper.vm.$nextTick()

    const simBar = wrapper.get('.contrast-report__sim-bar')
    expect(simBar.text()).toContain('Protanopia')

    const errorCheck = findCheck(wrapper, 'Error')
    expect(errorCheck.find('.contrast-check__level').text()).toBe('Fail')

    await errorCheck.find('.contrast-check__trigger').trigger('click')
    expect(errorCheck.find('.contrast-check__baseline').text()).toContain('Normal vision:')

    await simBar.get('button').trigger('click')
    await wrapper.vm.$nextTick()

    expect(store.visionSimulation).toBe('normal')
    expect(wrapper.find('.contrast-report__sim-bar').exists()).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('.contrast-check__trigger').element)

    wrapper.unmount()
  })

  it('keeps the popover open when focus enters it and restores focus to its trigger on Escape', async () => {
    const wrapper = mount(ContrastReport, { attachTo: document.body })
    const primaryCheck = findCheck(wrapper, 'Primary')
    const trigger = primaryCheck.get('.contrast-check__trigger')

    ;(trigger.element as HTMLElement).focus()
    await trigger.trigger('click')

    const popover = primaryCheck.get('.contrast-check__popover')
    expect(popover.attributes('tabindex')).toBe('-1')

    await trigger.trigger('focusout', { relatedTarget: popover.element })
    expect(primaryCheck.find('.contrast-check__popover').exists()).toBe(true)

    ;(popover.element as HTMLElement).focus()
    await popover.trigger('keydown.esc')
    expect(primaryCheck.find('.contrast-check__popover').exists()).toBe(false)
    expect(document.activeElement).toBe(trigger.element)

    wrapper.unmount()
  })

  it('clears the open popover when the active harmony removes that role', async () => {
    const store = usePaletteStore()
    const wrapper = mount(ContrastReport)
    const secondaryCheck = findCheck(wrapper, 'Secondary')

    await secondaryCheck.get('.contrast-check__trigger').trigger('click')
    expect(wrapper.find('.contrast-check__popover').exists()).toBe(true)

    store.setHarmonyType('monochromatic')
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.contrast-check__popover').exists()).toBe(false)

    store.setHarmonyType('complementary')
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.contrast-check__popover').exists()).toBe(false)
  })
})
