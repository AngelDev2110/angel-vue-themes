import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ColorBlindnessAudit from '../ColorBlindnessAudit.vue'
import { usePaletteStore } from '../../../stores/paletteStore'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('ColorBlindnessAudit', () => {
  it('renders an audit card for each of the four CVD conditions', () => {
    const wrapper = mount(ColorBlindnessAudit)
    const titles = wrapper.findAll('.cvd-card__title').map((node) => node.text())

    expect(titles).toEqual(['Protanopia', 'Deuteranopia', 'Tritanopia', 'Achromatopsia'])
  })

  it('shows conflict severity and AA drops at first glance while keeping secondary details collapsed', async () => {
    const wrapper = mount(ColorBlindnessAudit)
    const cards = wrapper.findAll('.cvd-card')
    const protanCard = cards.find((card) => card.find('.cvd-card__title').text() === 'Protanopia')
    const deutanCard = cards.find((card) => card.find('.cvd-card__title').text() === 'Deuteranopia')

    expect(protanCard?.find('.cvd-card__details').exists()).toBe(false)
    expect(protanCard?.find('.cvd-tech-note').exists()).toBe(false)
    expect(protanCard?.find('.cvd-regression-list').text()).toContain('Error text loses AA contrast')
    expect(protanCard?.find('.cvd-regression-list').text()).toContain('Fail')
    expect(deutanCard?.find('.cvd-conflict-list').text()).toContain('Success')
    expect(deutanCard?.find('.cvd-conflict-list').text()).toContain('Virtually identical')

    const detailsBtn = protanCard?.get('.cvd-card__details-btn')
    expect(detailsBtn?.attributes('aria-expanded')).toBe('false')

    await detailsBtn?.trigger('click')

    expect(detailsBtn?.attributes('aria-expanded')).toBe('true')
    expect(protanCard?.find('.cvd-card__details').exists()).toBe(true)
    expect(protanCard?.find('.cvd-card__strips').exists()).toBe(true)
    expect(protanCard?.find('.cvd-tech-note').exists()).toBe(true)
    expect(protanCard?.find('.cvd-regression-list').text()).toContain('below 4.5:1 AA')
  })

  it('keeps advisory brand-status overlaps collapsed inside expanded card details', async () => {
    const store = usePaletteStore()
    store.setHarmonyType('triadic')
    const wrapper = mount(ColorBlindnessAudit)

    const cardWithOverlaps = wrapper.findAll('.cvd-card').find((card) => {
      const title = card.find('.cvd-card__title').text()
      const audit = store.cvdAudits.find((entry) => entry.metadata.label === title)
      return (audit?.crossGroupOverlaps.length ?? 0) > 0
    })

    expect(cardWithOverlaps).toBeTruthy()
    await cardWithOverlaps?.get('.cvd-card__details-btn').trigger('click')

    const advisory = cardWithOverlaps?.find('.cvd-advisory')
    expect(advisory?.exists()).toBe(true)
    expect(advisory?.attributes('open')).toBeUndefined()
  })

  it('auto-fixes all four CVD modes on click, restores on Undo fix, and preserves keyboard focus', async () => {
    const store = usePaletteStore()
    store.setHarmonyType('triadic')
    const wrapper = mount(ColorBlindnessAudit, { attachTo: document.body })

    expect(wrapper.find('.cvd-summary__title').text()).toContain(
      `${store.totalCvdIssueCount} color-vision issues`,
    )

    await wrapper.get('.cvd-summary__autofix').trigger('click')
    await wrapper.vm.$nextTick()

    expect(store.totalCvdIssueCount).toBe(0)
    expect(wrapper.find('.cvd-summary__title').text()).toContain('0 color-vision issues')
    expect(wrapper.find('.cvd-summary__autofix').exists()).toBe(false)

    const undoButton = wrapper
      .findAll('button')
      .find((button) => button.text().includes('Undo fix'))
    expect(undoButton).toBeTruthy()
    expect(document.activeElement).toBe(undoButton?.element)

    await undoButton?.trigger('click')
    await wrapper.vm.$nextTick()
    expect(store.totalCvdIssueCount).toBeGreaterThan(0)
    expect(document.activeElement).toBe(wrapper.get('.cvd-summary__autofix').element)

    wrapper.unmount()
  })

  it('toggles live preview simulation from a card preview button and updates aria-pressed', async () => {
    const store = usePaletteStore()
    const wrapper = mount(ColorBlindnessAudit)

    const deutanButton = wrapper
      .findAll('.cvd-card__preview-btn')
      .find((btn) => btn.text().includes('Deuteranopia'))

    expect(deutanButton?.attributes('aria-pressed')).toBe('false')

    await deutanButton?.trigger('click')
    expect(store.visionSimulation).toBe('deuteranopia')
    expect(deutanButton?.attributes('aria-pressed')).toBe('true')

    await deutanButton?.trigger('click')
    expect(store.visionSimulation).toBe('normal')
    expect(deutanButton?.attributes('aria-pressed')).toBe('false')
  })

  it('emits open-tune when clicking Adjust in Tune on an expanded card with brand conflicts', async () => {
    const store = usePaletteStore()
    store.setHarmonyType('triadic')
    const wrapper = mount(ColorBlindnessAudit)

    const cardWithBrandConflicts = wrapper.findAll('.cvd-card').find((card) => {
      const title = card.find('.cvd-card__title').text()
      const audit = store.cvdAudits.find((entry) => entry.metadata.label === title)
      return (audit?.brandConflicts.length ?? 0) > 0
    })

    expect(cardWithBrandConflicts).toBeTruthy()
    await cardWithBrandConflicts?.get('.cvd-card__details-btn').trigger('click')

    const tuneButton = cardWithBrandConflicts?.find('.cvd-card__tune-btn')
    expect(tuneButton?.exists()).toBe(true)

    await tuneButton?.trigger('click')
    expect(wrapper.emitted('open-tune')).toHaveLength(1)
  })

  it('explains the CVD models and OKLab distance threshold in a collapsed-by-default disclosure', () => {
    const wrapper = mount(ColorBlindnessAudit)
    const details = wrapper.find('.cvd-methodology')

    expect(details.exists()).toBe(true)
    expect(details.attributes('open')).toBeUndefined()
    expect(details.find('.cvd-methodology__summary').text()).toBe('How is this calculated?')

    const body = details.find('.cvd-methodology__body').text()
    expect(body).toContain('Viénot')
    expect(body).toContain('Brettel')
    expect(body).toContain('CIEDE2000')
    expect(body).toContain('15')
  })
})
