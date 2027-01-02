import { describe, expect, it } from 'vitest'
import type { Stage } from '../../core-pkg/board'
import { translate } from '../../i18n'
import {
	badgeColor,
	badgeGeometry,
	badgeNameKey,
	badgeNumber,
	numberFontSize,
	parseBadgeNumber,
} from './badge'

const STAGES: Stage[] = [
	{ number: 1, nameKey: 'stage.1', icon: 'badge-initiation', color: '#610348' },
	{ number: 2, nameKey: 'stage.2', icon: 'badge-expedition', color: '#580361' },
	{ number: 3, nameKey: 'stage.3', icon: 'badge-formation', color: '#100361' },
]

describe('The badge figure', () => {
	it('the_badge_geometry_fits_the_box_and_the_number_shrinks_with_its_length', () => {
		const g = badgeGeometry(28, 28)
		// The disc is centred, at 0.8 of the box; the icon disc is 0.36 of the box.
		expect([g.disc.cx, g.disc.cy]).toEqual([14, 14])
		expect(g.disc.r).toBeCloseTo(11.2, 9)
		expect(g.icon.r).toBeCloseTo(5.04, 9)
		// The icon centre is on the edge of the disc, at the bottom left.
		expect(Math.hypot(g.icon.cx - g.disc.cx, g.icon.cy - g.disc.cy)).toBeCloseTo(g.disc.r, 9)
		expect(g.icon.cx).toBeLessThan(g.disc.cx)
		expect(g.icon.cy).toBeGreaterThan(g.disc.cy)
		// Both circles stay in the box, so the box is the hit area and the selection outline.
		for (const c of [g.disc, g.icon]) {
			expect(c.cx - c.r).toBeGreaterThanOrEqual(0)
			expect(c.cy - c.r).toBeGreaterThanOrEqual(0)
			expect(c.cx + c.r).toBeLessThanOrEqual(28)
			expect(c.cy + c.r).toBeLessThanOrEqual(28)
		}
		// The font size: one and two digits at 0.5 of the diameter, three at 0.4, four at 0.3.
		const r = g.disc.r
		expect(numberFontSize(r, 1)).toBeCloseTo(11.2, 9)
		expect(numberFontSize(r, 2)).toBeCloseTo(11.2, 9)
		expect(numberFontSize(r, 3)).toBeCloseTo(8.96, 9)
		expect(numberFontSize(r, 4)).toBeCloseTo(6.72, 9)
		expect(numberFontSize(r, 4)).toBeLessThan(numberFontSize(r, 2))
		// A very long number is never wider than the disc.
		for (const digits of [5, 8, 12]) {
			expect(digits * 0.62 * numberFontSize(r, digits)).toBeLessThanOrEqual(2 * r)
		}
		// It scales with the box.
		expect(badgeGeometry(56, 56).disc.r).toBeCloseTo(22.4, 9)
	})

	it('a_box_that_is_not_square_keeps_the_disc_round', () => {
		const g = badgeGeometry(40, 20)
		expect([g.disc.cx, g.disc.cy, g.disc.r]).toEqual([20, 10, 8])
	})

	it('the_colour_follows_the_number_and_is_neutral_above_the_last_stage', () => {
		expect(badgeColor(2, STAGES)).toBe('#580361')
		expect(badgeColor(4, STAGES)).toBe('#333333')
		expect(badgeNumber(undefined)).toBe(1)
		expect(badgeNumber(0)).toBe(1)
		expect(badgeNumber(7)).toBe(7)
	})

	it('the_badge_name_follows_the_number', () => {
		const named = badgeNameKey(3, STAGES)
		expect(named.key).toBe('badge.name')
		expect(named.stage?.nameKey).toBe('stage.3')
		expect(badgeNameKey(12, STAGES)).toEqual({ key: 'badge.nameAbove' })
		// The tooltips of the interface, in both languages.
		const stage = translate('en', 'stage.3')
		expect(translate('en', 'badge.name').replace('{n}', '3').replace('{name}', stage)).toBe(
			'Lifecycle stage 3: Formation',
		)
		expect(translate('en', 'badge.nameAbove').replace('{n}', '12')).toBe('Stage 12')
		expect(translate('fr', 'badge.nameAbove').replace('{n}', '12')).toBe('Étape 12')
	})
})

describe('The number typed in the field of the toolbar', () => {
	it('parseBadgeNumber', () => {
		expect(parseBadgeNumber('7')).toBe(7)
		expect(parseBadgeNumber('007')).toBe(7)
		expect(parseBadgeNumber(' 12 ')).toBe(12)
		expect(parseBadgeNumber('9999')).toBe(9999)
		for (const bad of ['', '  ', '0', '000', 'a', '-1', '1.5', '12345', '1e3', '+3']) {
			expect(parseBadgeNumber(bad), bad).toBeNull()
		}
	})
})
