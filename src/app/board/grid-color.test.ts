import { describe, expect, it } from 'vitest'
import { gridDotColor } from './grid-color'

/** The relative luminance of a color `#rrggbb` (WCAG 2.1). */
function luminance(hex: string): number {
	const channel = (i: number) => {
		const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255
		return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
	}
	return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5)
}

/** The contrast ratio of two colors (WCAG 2.1). */
function contrast(a: string, b: string): number {
	const [la, lb] = [luminance(a), luminance(b)]
	return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

const GRID_CONTRAST = contrast('#f2f2f2', '#c4c4c4')

describe('The color of the dots follows the background of the page', () => {
	it('The default background gives the grey of the grid', () => {
		expect(gridDotColor('#f2f2f2')).toBe('#c4c4c4')
	})

	it('A black background gives lighter dots', () => {
		expect(gridDotColor('#000000')).toBe('#2f2f2f')
	})

	it('A white background gives darker dots', () => {
		expect(gridDotColor('#ffffff')).toBe('#cfcfcf')
	})

	it('A dark background keeps the dots discreet', () => {
		expect(gridDotColor('#1f1f1f')).toBe('#3f3f3f')
		for (const background of [
			'#1f1f1f',
			'#000000',
			'#ffffff',
			'#336699',
			'#d6edfe',
			'#808080',
			'#ffe2df',
			'#1f2a44',
		]) {
			const dot = gridDotColor(background)
			expect(dot).toMatch(/^#([0-9a-f]{2})\1\1$/)
			expect(Math.abs(contrast(background, dot) - GRID_CONTRAST)).toBeLessThan(0.05)
		}
	})
})
