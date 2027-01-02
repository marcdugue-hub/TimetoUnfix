import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import init, { Board, type ShapeDef } from '../../core-pkg/board'
import { INNER_RATIO, starPoints } from './star'

let kinds: ShapeDef[] = []

beforeAll(async () => {
	await init({ module_or_path: readFileSync(join(__dirname, '../../core-pkg/board_bg.wasm')) })
	kinds = new Board().definitions().kinds
})

describe('The star figure', () => {
	it('the_star_polygon_has_eight_points_and_the_letter_is_fixed', () => {
		// Eight points and the eight notches between them: sixteen vertices.
		const points = starPoints(28, 28)
		expect(points).toHaveLength(16)
		// One point is straight up, in the middle of the top edge, and the figure stays in its box.
		expect(points[0]).toEqual({ x: 14, y: 0 })
		for (const p of points) {
			expect(p.x).toBeGreaterThanOrEqual(-1e-9)
			expect(p.x).toBeLessThanOrEqual(28 + 1e-9)
			expect(p.y).toBeGreaterThanOrEqual(-1e-9)
			expect(p.y).toBeLessThanOrEqual(28 + 1e-9)
		}
		// The notches sit at the inner ratio of the outer radius, around the center.
		const radius = (p: { x: number; y: number }) => Math.hypot(p.x - 14, p.y - 14)
		points.forEach((p, i) => {
			expect(radius(p)).toBeCloseTo(i % 2 === 0 ? 14 : 14 * INNER_RATIO, 9)
		})
		// The letters are the data of the four kinds, M, I, E and D, whatever the language.
		const letter = (key: string) => kinds.find((d) => d.key === key)?.letter
		expect(
			['starMaintenance', 'starImprovement', 'starExtension', 'starDisruption'].map(letter),
		).toEqual(['M', 'I', 'E', 'D'])
	})

	it('a_box_that_is_not_square_keeps_the_star_round_in_its_smaller_side', () => {
		const points = starPoints(40, 20)
		for (const p of points) {
			expect(p.x).toBeGreaterThanOrEqual(10 - 1e-9)
			expect(p.x).toBeLessThanOrEqual(30 + 1e-9)
		}
	})
})
