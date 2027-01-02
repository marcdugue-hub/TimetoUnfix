import { describe, expect, it } from 'vitest'
import { ADVANCE, bannerFontSize, bannerPadding } from './banner'

const TEXT = 'Official unFIX card · © M3K · CC BY-NC-SA'

/** The width the fit estimates for a line of `size`, as the function itself reckons it. */
const widthOf = (text: string, size: number) => text.length * ADVANCE * size

describe('The font size of the banner of a card (change unfix-cards, design D5)', () => {
	it('is 60 percent of the strip when the line is short enough', () => {
		expect(bannerFontSize('M3K', 200, 14)).toBeCloseTo(8.4, 6)
	})

	it('shrinks until the line fits the width less two paddings', () => {
		const size = bannerFontSize(TEXT, 200, 14)
		expect(size).toBeLessThan(8.4)
		expect(widthOf(TEXT, size)).toBeLessThanOrEqual(200 - 2 * bannerPadding(200) + 1e-9)
	})

	it('keeps the line inside the strip at the default, doubled and minimum sizes', () => {
		for (const [w, h] of [
			[200, 14],
			[400, 28],
			[24, 1.68],
			[1000, 70],
		] as const) {
			const size = bannerFontSize(TEXT, w, h)
			expect(size, `${w} by ${h}`).toBeGreaterThan(0)
			expect(size, `${w} by ${h}`).toBeLessThanOrEqual(h * 0.6 + 1e-9)
			expect(widthOf(TEXT, size), `${w} by ${h}`).toBeLessThanOrEqual(w + 1e-9)
		}
	})

	it('is longer for the French text only when the width allows it', () => {
		const english = bannerFontSize(TEXT, 200, 14)
		const french = bannerFontSize(`Carte officielle unFIX · © M3K · CC BY-NC-SA`, 200, 14)
		expect(french).toBeLessThanOrEqual(english)
	})

	it('scales with the card', () => {
		expect(bannerFontSize(TEXT, 400, 28)).toBeCloseTo(2 * bannerFontSize(TEXT, 200, 14), 1)
	})
})
