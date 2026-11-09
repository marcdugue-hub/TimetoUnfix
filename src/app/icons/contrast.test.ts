import { describe, expect, it } from 'vitest'
import { ICON_COLORS } from '../colors'
import { contrastRatio, oklabDistance, pictogramColor, relativeLuminance } from './contrast'

/** The luminance each swatch must read, at four decimals, from the sRGB formula of the WCAG. */
const LUMINANCE: Record<string, number> = {
	'#ffffff': 1,
	'#d0d0d0': 0.6308,
	'#757575': 0.1779,
	'#000000': 0,
}

const BLACK = '#000'

describe('The relative luminance of a colour', () => {
	it('reads the four neutrals of the disc palette', () => {
		for (const [hex, luminance] of Object.entries(LUMINANCE)) {
			expect(relativeLuminance(hex), hex).toBeCloseTo(luminance, 4)
		}
	})

	it('reads the eight hues between 0.10 and 0.13', () => {
		for (const { hex } of ICON_COLORS.slice(4)) {
			const luminance = relativeLuminance(hex)
			expect(luminance, hex).toBeGreaterThan(0.1)
			expect(luminance, hex).toBeLessThan(0.13)
		}
	})

	it('reads the threshold on both sides', () => {
		// A grey just under 0.4 and one just over: 0.4 is the boundary of the rule.
		const under = relativeLuminance('#a6a6a6')
		const over = relativeLuminance('#b4b4b4')
		expect(under).toBeLessThan(0.4)
		expect(over).toBeGreaterThan(0.4)
	})

	it('takes a colour it cannot read as dark', () => {
		for (const bad of ['', 'not-a-colour', '#12', 'rgb(1, 2, 3)']) {
			expect(relativeLuminance(bad), bad).toBe(0)
		}
	})
})

describe('The colour of the pictogram', () => {
	const WHITE = '#ffffff'

	it('gives white on a dark disc', () => {
		for (const { hex } of ICON_COLORS.slice(2)) {
			expect(pictogramColor(BLACK, hex), hex).toBe(WHITE)
		}
	})

	it('keeps the colour of the definition on a light disc', () => {
		expect(pictogramColor(BLACK, '#ffffff')).toBe(BLACK)
		expect(pictogramColor(BLACK, '#d0d0d0')).toBe(BLACK)
	})

	it('gives white just under the threshold and the definition colour just over it', () => {
		expect(pictogramColor(BLACK, '#a6a6a6')).toBe(WHITE)
		expect(pictogramColor(BLACK, '#b4b4b4')).toBe(BLACK)
	})

	it('takes an unreadable disc as dark', () => {
		expect(pictogramColor(BLACK, 'nope')).toBe(WHITE)
	})

	it('keeps the tint of a Forum on a white disc and turns it white on plum', () => {
		const tint = '#3f8f33'
		expect(pictogramColor(tint, '#ffffff')).toBe(tint)
		expect(pictogramColor(tint, '#7a487c')).toBe(WHITE)
	})
})

describe('The color palette holds three neutrals and twelve hues in a strong and a light tone', () => {
	it('The contrast and distance functions give the known values', () => {
		expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 2)
		expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 2)
		expect(contrastRatio('#6c3faf', '#6c3faf')).toBeCloseTo(1, 2)
		expect(contrastRatio('#6c3faf', '#f2f2f2')).toBeCloseTo(contrastRatio('#f2f2f2', '#6c3faf'), 10)
		expect(oklabDistance('#6c3faf', '#6c3faf')).toBeCloseTo(0, 2)
		expect(oklabDistance('#000000', '#ffffff')).toBeCloseTo(1, 2)
		expect(oklabDistance('#ffffff', '#000000')).toBeCloseTo(1, 2)
	})
})
