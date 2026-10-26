import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import init, { Board, type ShapeDef } from '../core-pkg/board'
import { paletteGroups } from './paletteGroups'

/** The kinds of the table the core compiles: the groups are checked against what is defined. */
let kinds: ShapeDef[] = []

beforeAll(async () => {
	await init({ module_or_path: readFileSync(join(__dirname, '../core-pkg/board_bg.wasm')) })
	kinds = new Board().definitions().kinds
})

describe('The palette groups', () => {
	it('the_groups_are_in_the_order_of_the_spec', () => {
		const groups = paletteGroups(kinds)
		expect(groups.map((g) => g.key)).toEqual(['baseTurf', 'forum', 'crew', 'note', 'person'])
		// The Base and Turf group comes first, the Avatars last (spec `icon-toolbar`).
		expect(groups[0]?.label).toBe('palette.family.baseTurf')
		expect(groups.at(-1)?.testId).toBe('palette-group-person')
		expect(groups.map((g) => g.testId)).toEqual([
			'palette-group-base-turf',
			'palette-group-forum',
			'palette-group-crew',
			'palette-group-note',
			'palette-group-person',
		])
	})

	it('the_groups_hold_their_tiles', () => {
		const groups = paletteGroups(kinds)
		const keys = (key: string) => groups.find((g) => g.key === key)?.tiles.map((t) => t.key) ?? []
		expect(keys('baseTurf')).toEqual(['baseStronglyAligned', 'turfTeamOfTeams'])
		expect(keys('forum')).toHaveLength(10)
		expect(keys('crew')).toHaveLength(7)
		expect(keys('note')).toEqual(['postIt', 'text'])
		expect(keys('person')).toEqual([
			'avatar',
			'avatarSlightlySmiling',
			'avatarSmiling',
			'avatarLead',
		])
		// 25 shape tiles in all, and no hidden or legacy kind among them.
		const tiles = groups.flatMap((g) => g.tiles)
		expect(tiles).toHaveLength(25)
		expect(tiles.map((t) => t.key)).not.toContain('base')
		expect(tiles.map((t) => t.key)).not.toContain('turf')
		expect(tiles.map((t) => t.key)).not.toContain('turfHouse')
	})

	it('no_kind_is_shown_in_two_groups', () => {
		const keys = paletteGroups(kinds).flatMap((g) => g.tiles.map((t) => t.key))
		expect(new Set(keys).size).toBe(keys.length)
	})
})
