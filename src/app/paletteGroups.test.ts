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
			'crew',
			'forum',
			'person',
			'annotation',
			'facilitation',
		])
		// The Base and Turf group comes first, the Facilitation tools last (spec `icon-toolbar`,
		// issue #127: the order the owner builds a diagram in).
		expect(groups[0]?.label).toBe('palette.family.baseTurf')
		expect(groups.at(-1)?.label).toBe('palette.family.facilitation')
		expect(groups.map((g) => g.testId)).toEqual([
			'palette-group-base-turf',
			'palette-group-crew',
			'palette-group-forum',
			'palette-group-person',
			'palette-group-annotation',
			'palette-group-facilitation',
		])
	})

	it('the_fifth_group_holds_the_annotations_tile', () => {
		const groups = paletteGroups(kinds)
		expect(groups).toHaveLength(6)
		const fifth = groups[4]
		expect(fifth?.label).toBe('palette.family.annotation')
		// Only the Maintenance star has a tile: the three others are reached from the toolbar.
		expect(fifth?.tiles.map((t) => t.key)).toEqual([
			'starMaintenance',
			'lifecycleBadge',
			'teamSteady',
		])
		expect(groups.flatMap((g) => g.tiles)).toHaveLength(28)
	})

	it('the_annotations_group_holds_the_star_the_badge_and_the_steady_team', () => {
		const groups = paletteGroups(kinds)
		expect(groups).toHaveLength(6)
		expect(groups[4]?.tiles.map((t) => t.key)).toEqual([
			'starMaintenance',
			'lifecycleBadge',
			'teamSteady',
		])
		expect(groups.flatMap((g) => g.tiles)).toHaveLength(28)
	})

	it('the_facilitation_group_holds_its_tiles_and_commands_in_order', () => {
		const groups = paletteGroups(kinds)
		const facilitation = groups.find((g) => g.key === 'facilitation')
		expect(facilitation?.tiles.map((t) => t.key)).toEqual(['postIt', 'text'])
		expect(facilitation?.commands).toEqual(['legend', 'cards', 'importImage'])
		// No other group holds a command.
		for (const group of groups.filter((g) => g.key !== 'facilitation')) {
			expect(group.commands, group.key).toEqual([])
		}
	})

	it('the_groups_hold_their_tiles', () => {
		const groups = paletteGroups(kinds)
		const keys = (key: string) => groups.find((g) => g.key === key)?.tiles.map((t) => t.key) ?? []
		expect(keys('baseTurf')).toEqual(['baseStronglyAligned', 'turfTeamOfTeams'])
		expect(keys('forum')).toHaveLength(10)
		expect(keys('crew')).toHaveLength(7)
		expect(keys('facilitation')).toEqual(['postIt', 'text'])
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
