import { describe, expect, it } from 'vitest'
import { DEFAULT_CHOICES, initialChoices, recordedChoices, shouldRecord } from './choices'

describe('the choices of the Export dialog', () => {
	it('start from SVG, x2, background on and the grid setting for a document without a record', () => {
		expect(initialChoices(undefined, false)).toEqual({
			format: 'svg',
			scale: 2,
			background: true,
			grid: false,
		})
		expect(initialChoices(undefined, true).grid).toBe(true)
		expect(DEFAULT_CHOICES.scale).toBe(2)
	})

	it('start from the record, grid included, when the document has one', () => {
		const recorded = { format: 'png', scale: 4, background: false, grid: true } as const
		expect(initialChoices(recorded, false)).toEqual(recorded)
		expect(initialChoices({ ...recorded, grid: false }, true).grid).toBe(false)
	})

	it('are recorded only when one of the four values differs from the start', () => {
		const start = initialChoices(undefined, false)
		expect(shouldRecord(start, { ...start })).toBe(false)
		expect(shouldRecord(start, { ...start, format: 'png' })).toBe(true)
		expect(shouldRecord(start, { ...start, scale: 4 })).toBe(true)
		expect(shouldRecord(start, { ...start, background: false })).toBe(true)
		expect(shouldRecord(start, { ...start, grid: true })).toBe(true)
	})

	it('count a change of the scale of an SVG, since all four values are kept', () => {
		const start = initialChoices(undefined, false)
		expect(shouldRecord(start, { ...start, format: 'svg', scale: 1 })).toBe(true)
	})
})

const KEPT = 'The choices of the dialog are kept in the document'

describe(KEPT, () => {
	it('Desktop: a PDF export keeps the recorded format', () => {
		const started = { format: 'png', scale: 4, background: true, grid: false } as const
		const recorded = recordedChoices(started, { ...started, format: 'pdf', background: false })
		expect(recorded).toEqual({ format: 'png', scale: 4, background: false, grid: false })
		expect(shouldRecord(started, recorded)).toBe(true)
		// Another format than PDF is recorded as it is.
		expect(recordedChoices(started, { ...started, format: 'svg' })).toEqual({
			...started,
			format: 'svg',
		})
	})

	it('Desktop: a PDF export with the values it started with records nothing', () => {
		const started = initialChoices(undefined, false)
		const recorded = recordedChoices(started, { ...started, format: 'pdf' })
		expect(recorded).toEqual(started)
		expect(shouldRecord(started, recorded)).toBe(false)
	})
})
