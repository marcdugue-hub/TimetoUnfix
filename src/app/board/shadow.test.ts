import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ShapeDef } from '../../core-pkg/board'
import init, { Board } from '../../core-pkg/board'
import { bodyOf, SHADOW, shadowTransforms } from './shadow'

/**
 * The one shadow of `shape-shadows` and the body each drawing of a kind casts it with (change
 * `image-shadow-rotation`, design D2). The body is chosen from the definition and the mode only,
 * never from the key: the table of the core is read as the board reads it.
 */

let kinds: ShapeDef[] = []

beforeAll(async () => {
	await init({ module_or_path: readFileSync(join(__dirname, '../../core-pkg/board_bg.wasm')) })
	kinds = new Board().definitions().kinds
})

const kind = (key: string): ShapeDef => {
	const def = kinds.find((d) => d.key === key)
	if (!def) throw new Error(`no definition ${key}`)
	return def
}

describe('Every element casts the same soft shadow, lit from the top left', () => {
	it('The shadow is black at 15 % and offset down and to the right', () => {
		// 4 to the right and 4 down: the light comes from the top left (change `shadow-direction`).
		expect(SHADOW).toEqual({
			dx: 4,
			dy: 4,
			stdDeviation: 5,
			'flood-color': '#000',
			'flood-opacity': 0.15,
		})
	})

	it('A Base with no fill casts the shadow of its outline', () => {
		// A Base has no fill of its own: its body is its figure, the outline alone when the shape
		// carries no fill.
		expect(kind('base').style.fill).toBeUndefined()
		expect(bodyOf(kind('base'), false)).toBe('figure')
		expect(bodyOf(kind('baseFullySegregated'), false)).toBe('figure')
	})

	it('A Base drawn as a marker casts the shadow of its ring', () => {
		expect(bodyOf(kind('base'), true)).toBe('marker')
	})

	it('A free text casts the shadow of its text', () => {
		expect(bodyOf(kind('text'), false)).toBe('text')
		// A Post-it, which paints a surface, casts the shadow of its figure.
		expect(bodyOf(kind('postIt'), false)).toBe('figure')
	})

	it('An image, a card and the legend cast the shadow', () => {
		expect(bodyOf(kind('image'), false)).toBe('image')
		expect(bodyOf(kind('card'), false)).toBe('image')
		expect(bodyOf(kind('legend'), false)).toBe('legend')
	})

	it('Every kind of the palette casts the shadow', () => {
		expect(bodyOf(kind('avatar'), false)).toBe('avatar')
		for (const key of [
			'crewGovernance',
			'forumMarket',
			'turfTeamOfTeams',
			'starMaintenance',
			'lifecycleBadge',
			'teamSteady',
		]) {
			expect(bodyOf(kind(key), false), key).toBe('figure')
		}
	})
})

describe('The shadow keeps its direction when the element turns', () => {
	it('The shadow of a turned Post-it falls down and to the right', () => {
		// The body turns with the shape; the group that carries the filter is turned back, so the
		// offset of the shadow is in the unturned frame of the board (design D3).
		expect(shadowTransforms(90)).toEqual({ outer: 'rotate(-90)', inner: 'rotate(90)' })
		expect(shadowTransforms(30)).toEqual({ outer: 'rotate(-30)', inner: 'rotate(30)' })
		// An upright shape gets no transform: its drawing is the one it had before.
		expect(shadowTransforms(0)).toBeUndefined()
	})
})
