import { describe, expect, it } from 'vitest'
import { PICKER_COLORS, WHITE as WHITE_SWATCH } from '../colors'
import {
	contrastRatio,
	DARK_DISC,
	oklabDistance,
	pictogramColor,
	relativeLuminance,
} from './contrast'

/** The luminance each swatch must read, at four decimals, from the sRGB formula of the WCAG. */
const LUMINANCE: Record<string, number> = {
	'#000000': 0,
	'#6b6b6b': 0.147,
	'#ffffff': 1,
}

const BLACK = '#000'

describe('The relative luminance of a colour', () => {
	it('reads the three neutrals of the palette', () => {
		expect(PICKER_COLORS.slice(0, 3).map((swatch) => swatch.hex)).toEqual(Object.keys(LUMINANCE))
		for (const [hex, luminance] of Object.entries(LUMINANCE)) {
			expect(relativeLuminance(hex), hex).toBeCloseTo(luminance, 4)
		}
	})

	it('reads every picker swatch other than White under the threshold 0.4', () => {
		// The reason of `shape-icons` › Every colored swatch of the palette gives a white pictogram.
		const colored = PICKER_COLORS.filter((swatch) => swatch.hex !== WHITE_SWATCH)
		expect(colored).toHaveLength(14)
		for (const { hex } of colored) {
			expect(relativeLuminance(hex), hex).toBeLessThan(DARK_DISC)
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
		for (const { hex } of PICKER_COLORS.filter((swatch) => swatch.hex !== WHITE_SWATCH)) {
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

	it('keeps the tint of a Forum on a white disc and turns it white on violet', () => {
		const tint = '#3f8f33'
		expect(pictogramColor(tint, '#ffffff')).toBe(tint)
		expect(pictogramColor(tint, '#6c3faf')).toBe(WHITE)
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
