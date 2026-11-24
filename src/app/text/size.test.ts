import { describe, expect, it } from 'vitest'
import {
	effectiveTextSize,
	parseTextSize,
	shownTextSize,
	stepTextSize,
	TEXT_SIZE_MAX,
	TEXT_SIZE_MIN,
	textSizeTargets,
} from './size'

/**
 * The pure parts of the text size (change `text-size`, design D4): the effective size of an
 * element, and what the control reads, shows and sends.
 */

describe('The effective text size of an element follows one rule', () => {
	it('An element with no size keeps the size of its kind', () => {
		expect(effectiveTextSize({}, undefined)).toBeUndefined()
		expect(effectiveTextSize({ fontSize: 24 }, undefined)).toBe(24)
		// The size of the family applies only when the element holds none.
		expect(effectiveTextSize({}, 18)).toBe(18)
		expect(effectiveTextSize({ fontSize: 24 }, 18)).toBe(24)
	})
})

describe('The text size is chosen with minus, a field, plus and Auto', () => {
	it('A typed size is brought back within the bounds', () => {
		expect(TEXT_SIZE_MIN).toBe(6)
		expect(TEXT_SIZE_MAX).toBe(200)
		expect(parseTextSize('300')).toBe(200)
		expect(parseTextSize('2')).toBe(6)
		expect(parseTextSize('12.6')).toBe(13)
		expect(parseTextSize(' 24 ')).toBe(24)
	})

	it('A text that is not a number changes nothing', () => {
		expect(parseTextSize('')).toBeUndefined()
		expect(parseTextSize('   ')).toBeUndefined()
		expect(parseTextSize('abc')).toBeUndefined()
		expect(parseTextSize('12px')).toBeUndefined()
	})

	it('Plus stops at 200', () => {
		expect(stepTextSize(199, 1)).toBe(200)
		expect(stepTextSize(200, 1)).toBe(200)
		const shown = shownTextSize([200], [200])
		expect(shown.canPlus).toBe(false)
		expect(shown.canMinus).toBe(true)
	})

	it('Minus stops at 6', () => {
		expect(stepTextSize(7, -1)).toBe(6)
		expect(stepTextSize(6, -1)).toBe(6)
		const shown = shownTextSize([6], [6])
		expect(shown.canMinus).toBe(false)
		expect(shown.canPlus).toBe(true)
	})

	it('The placeholder shows the effective size', () => {
		expect(shownTextSize([undefined], [72])).toEqual({
			value: undefined,
			placeholder: '72',
			auto: true,
			canMinus: true,
			canPlus: true,
		})
		expect(shownTextSize([24], [24])).toEqual({
			value: 24,
			placeholder: '',
			auto: false,
			canMinus: true,
			canPlus: true,
		})
	})
})

describe('The text size applies to every selected element that carries text', () => {
	it('Different sizes show a dash', () => {
		const shown = shownTextSize([20, 30], [20, 30])
		expect(shown.value).toBeUndefined()
		expect(shown.placeholder).toBe('—')
		expect(shown.auto).toBe(false)
		// No size held and different effective sizes: a dash too.
		expect(shownTextSize([undefined, undefined], [72, 14]).placeholder).toBe('—')
		expect(shownTextSize([undefined, undefined], [14, 14]).placeholder).toBe('14')
	})

	it('A shared size is shown', () => {
		expect(shownTextSize([20, 20], [20, 20]).value).toBe(20)
		// Plus is disabled only when every element is at 200.
		expect(shownTextSize([200, 30], [200, 30]).canPlus).toBe(true)
		expect(shownTextSize([200, 200], [200, 200]).canPlus).toBe(false)
	})

	it('Plus steps each element from its own size', () => {
		const items = [
			{ id: 'a', value: 20, effective: 20 },
			{ id: 'b', value: undefined, effective: 14 },
			{ id: 'c', value: 200, effective: 200 },
		]
		expect(textSizeTargets(items, { kind: 'step', delta: 1 })).toEqual([
			{ id: 'a', size: 21 },
			{ id: 'b', size: 15 },
			{ id: 'c', size: 200 },
		])
		expect(textSizeTargets(items, { kind: 'set', value: 18 })).toEqual([
			{ id: 'a', size: 18 },
			{ id: 'b', size: 18 },
			{ id: 'c', size: 18 },
		])
		expect(textSizeTargets(items, { kind: 'auto' })).toEqual([
			{ id: 'a', size: undefined },
			{ id: 'b', size: undefined },
			{ id: 'c', size: undefined },
		])
	})
})
