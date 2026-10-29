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
		expect(groups.map((g) => g.key)).toEqual([
			'baseTurf',
			'forum',
			'crew',
			'note',
			'person',
			'annotation',
		])
		// The Base and Turf group comes first, the Annotations last (spec `icon-toolbar`).
		expect(groups[0]?.label).toBe('palette.family.baseTurf')
		expect(groups.at(-1)?.testId).toBe('palette-group-annotation')
		expect(groups.map((g) => g.testId)).toEqual([
			'palette-group-base-turf',
			'palette-group-forum',
			'palette-group-crew',
			'palette-group-note',
			'palette-group-person',
			'palette-group-annotation',
		])
	})

	it('the_sixth_group_holds_the_annotations_tile', () => {
		const groups = paletteGroups(kinds)
		expect(groups).toHaveLength(6)
		const last = groups.at(-1)
		expect(last?.label).toBe('palette.family.annotation')
		// Only the Maintenance star has a tile: the three others are reached from the toolbar.
		expect(last?.tiles.map((t) => t.key)).toEqual([
			'starMaintenance',
			'lifecycleBadge',
			'teamSteady',
		])
		expect(groups.flatMap((g) => g.tiles)).toHaveLength(28)
	})

	it('the_annotations_group_holds_the_star_the_badge_and_the_steady_team', () => {
		const groups = paletteGroups(kinds)
		expect(groups).toHaveLength(6)
		expect(groups.at(-1)?.tiles.map((t) => t.key)).toEqual([
			'starMaintenance',
			'lifecycleBadge',
			'teamSteady',
		])
		expect(groups.flatMap((g) => g.tiles)).toHaveLength(28)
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
		expect(keys('annotation')).toEqual(['starMaintenance', 'lifecycleBadge', 'teamSteady'])
		// 28 shape tiles in all, and no hidden or legacy kind among them.
		const tiles = groups.flatMap((g) => g.tiles)
		expect(tiles).toHaveLength(28)
		expect(tiles.map((t) => t.key)).not.toContain('starExtension')
		expect(tiles.map((t) => t.key)).not.toContain('teamDynamic')
		expect(tiles.map((t) => t.key)).not.toContain('base')
		expect(tiles.map((t) => t.key)).not.toContain('turf')
		expect(tiles.map((t) => t.key)).not.toContain('turfHouse')
	})

	it('no_kind_is_shown_in_two_groups', () => {
		const keys = paletteGroups(kinds).flatMap((g) => g.tiles.map((t) => t.key))
		expect(new Set(keys).size).toBe(keys.length)
	})
})
