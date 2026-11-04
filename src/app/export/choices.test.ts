import { describe, expect, it } from 'vitest'
import { DEFAULT_CHOICES, initialChoices, shouldRecord } from './choices'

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
