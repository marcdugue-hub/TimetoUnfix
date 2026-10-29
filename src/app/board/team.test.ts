import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import init, { Board, type ShapeDef } from '../../core-pkg/board'
import { SHORT_RATIO, teamGeometry } from './team'

let kinds: ShapeDef[] = []

beforeAll(async () => {
	await init({ module_or_path: readFileSync(join(__dirname, '../../core-pkg/board_bg.wasm')) })
	kinds = new Board().definitions().kinds
})

const KEYS = ['teamSteady', 'teamDynamic', 'teamMission', 'teamLiquid']

/** The two axes of the cards, read from the table the core compiles. */
function axes(key: string): { dashed: boolean; longArrows: boolean } {
	const p = kinds.find((d) => d.key === key)?.primitive
	if (p?.type !== 'team') throw new Error(`${key} is not a team`)
	return { dashed: p.dashed, longArrows: p.longArrows }
}

describe('The team figure', () => {
	it('the_team_figure_has_a_circle_four_dots_and_two_arrows', () => {
		// The axes come from the table: Steady plain and long, Dynamic dashed and long, Mission plain
		// and short, Liquid dashed and short.
		expect(KEYS.map(axes)).toEqual([
			{ dashed: false, longArrows: true },
			{ dashed: true, longArrows: true },
			{ dashed: false, longArrows: false },
			{ dashed: true, longArrows: false },
		])
		for (const [w, h] of [
			[56, 28],
			[84, 42],
		] as const) {
			for (const key of KEYS) {
				const { dashed, longArrows } = axes(key)
				const g = teamGeometry(w, h, dashed, longArrows)
				// A circle centred in the box, 0.75 of its height.
				expect([g.circle.cx, g.circle.cy]).toEqual([w / 2, h / 2])
				expect(g.circle.r).toBeCloseTo(0.375 * h, 9)
				// A plain circle has no dash; a dashed one has a pattern that follows the box.
				if (dashed) expect(g.circle.dash).toBeCloseTo(0.1 * 2 * g.circle.r, 9)
				else expect(g.circle.dash).toBeUndefined()
				// Four dots, inside the circle, the same for the four kinds.
				expect(g.dots).toHaveLength(4)
				for (const dot of g.dots) {
					expect(Math.hypot(dot.cx - g.circle.cx, dot.cy - g.circle.cy) + dot.r).toBeLessThan(
						g.circle.r,
					)
				}
				// Two arrows, one on each side, of the same length, pointing away from the circle.
				expect(g.arrows.map((a) => a.side)).toEqual(['left', 'right'])
				const [left, right] = g.arrows
				expect(left?.length).toBeCloseTo(right?.length ?? Number.NaN, 9)
				const full = (w - 2 * g.circle.r) / 2
				expect(left?.length).toBeCloseTo(longArrows ? full : SHORT_RATIO * full, 9)
				expect(left?.tail.x).toBeCloseTo(g.circle.cx - g.circle.r, 9)
				expect(left?.tip.x).toBeCloseTo(g.circle.cx - g.circle.r - (left?.length ?? 0), 9)
				expect(right?.tail.x).toBeCloseTo(g.circle.cx + g.circle.r, 9)
				expect(right?.tip.x).toBeCloseTo(g.circle.cx + g.circle.r + (right?.length ?? 0), 9)
				// A long arrow reaches the edge of the box and no arrow leaves it.
				if (longArrows) {
					expect(left?.tip.x).toBeCloseTo(0, 9)
					expect(right?.tip.x).toBeCloseTo(w, 9)
				}
			}
		}
	})

	it('a_short_arrow_is_forty_percent_of_a_long_one', () => {
		expect(SHORT_RATIO).toBe(0.4)
		// At the default size: 17.5 and 7. At 84 by 42: 26.25 and 10.5.
		expect(teamGeometry(56, 28, false, true).arrows[0]?.length).toBeCloseTo(17.5, 9)
		expect(teamGeometry(56, 28, false, false).arrows[0]?.length).toBeCloseTo(7, 9)
		expect(teamGeometry(84, 42, false, true).arrows[0]?.length).toBeCloseTo(26.25, 9)
		expect(teamGeometry(84, 42, false, false).arrows[0]?.length).toBeCloseTo(10.5, 9)
	})

	it('the_head_of_an_arrow_never_outgrows_its_arrow', () => {
		for (const longArrows of [true, false]) {
			const g = teamGeometry(56, 28, false, longArrows)
			for (const a of g.arrows) {
				expect(a.head).toBeLessThanOrEqual(0.6 * a.length + 1e-9)
				expect(a.head).toBeGreaterThan(0)
			}
		}
	})
})
