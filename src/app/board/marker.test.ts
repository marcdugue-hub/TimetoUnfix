import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ShapeDef } from '../../core-pkg/board'
import init, { Board } from '../../core-pkg/board'
import { isMarker, markerTextSpec } from './marker'

/**
 * The mode of a Base, read from its box (spec `base-marker`, design D7). The page and the core each
 * compute it, from the same `marker` part of the definition: the boundary is pinned here so that
 * the two cannot drift silently.
 */

let kinds: ShapeDef[] = []

beforeAll(async () => {
	await init({ module_or_path: readFileSync(join(__dirname, '../../core-pkg/board_bg.wasm')) })
	kinds = new Board().definitions().kinds
})

const kind = (key: string) => kinds.find((d) => d.key === key)

describe('The mode of a Base', () => {
	it('the mode is a box under the threshold on either side', () => {
		const base = kind('base')
		expect(isMarker(base, 95.9, 200)).toBe(true)
		expect(isMarker(base, 200, 95.9)).toBe(true)
		expect(isMarker(base, 96, 96)).toBe(false)
		expect(isMarker(base, 40, 40)).toBe(true)
		expect(isMarker(base, 416, 400)).toBe(false)
		// A kind whose definition states no marker part never becomes one.
		expect(isMarker(kind('crewBar'), 20, 20)).toBe(false)
		expect(isMarker(undefined, 20, 20)).toBe(false)
	})

	it('the name of a marker is plain and below', () => {
		const spec = markerTextSpec(kind('base'))
		expect(spec).toBeDefined()
		expect(spec?.plain).toBe(true)
		expect(spec?.placement).toEqual({ type: 'below', gap: 4, width: 96 })
		expect(spec?.minFont).toBe(spec?.maxFont)
		expect(spec?.grow).toBe(false)
		expect(spec?.area).toEqual({ top: 0, right: 0, bottom: 0, left: 0 })
	})
})
