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
			'shapes',
		])
		// The Base and Turf group comes first, the Shapes group last (spec `icon-toolbar`, issue
		// #127: the order the owner builds a diagram in; change `shapes-core` adds the Shapes group).
		expect(groups[0]?.label).toBe('palette.family.baseTurf')
		expect(groups.at(-2)?.label).toBe('palette.family.facilitation')
		expect(groups.at(-1)?.label).toBe('palette.family.shapes')
		expect(groups.map((g) => g.testId)).toEqual([
			'palette-group-base-turf',
			'palette-group-crew',
			'palette-group-forum',
			'palette-group-person',
			'palette-group-annotation',
			'palette-group-facilitation',
			'palette-group-shapes',
		])
	})

	it('the_fifth_group_holds_the_annotations_tile', () => {
		const groups = paletteGroups(kinds)
		expect(groups).toHaveLength(7)
		const fifth = groups[4]
		expect(fifth?.label).toBe('palette.family.annotation')
		// Only the Maintenance star has a tile: the three others are reached from the toolbar.
		expect(fifth?.tiles.map((t) => t.key)).toEqual([
			'starMaintenance',
			'lifecycleBadge',
			'teamSteady',
		])
		expect(groups.flatMap((g) => g.tiles)).toHaveLength(35)
	})

	it('the_annotations_group_holds_the_star_the_badge_and_the_steady_team', () => {
		const groups = paletteGroups(kinds)
		expect(groups).toHaveLength(7)
		expect(groups[4]?.tiles.map((t) => t.key)).toEqual([
			'starMaintenance',
			'lifecycleBadge',
			'teamSteady',
		])
		expect(groups.flatMap((g) => g.tiles)).toHaveLength(35)
	})

	it('the_facilitation_group_holds_its_tiles_and_commands_in_order', () => {
		const groups = paletteGroups(kinds)
		const facilitation = groups.find((g) => g.key === 'facilitation')
		expect(facilitation?.tiles.map((t) => t.key)).toEqual(['postIt', 'text', 'frame'])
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
		expect(keys('facilitation')).toEqual(['postIt', 'text', 'frame'])
		expect(keys('person')).toEqual(['avatar', 'avatarSlightlySmiling', 'avatarRobot', 'avatarLead'])
		expect(keys('annotation')).toEqual(['starMaintenance', 'lifecycleBadge', 'teamSteady'])
		expect(keys('shapes')).toEqual([
			'shapeOval',
			'shapeRect',
			'shapeDiamond',
			'shapeTriangle',
			'shapeStart',
			'shapeSubprocess',
		])
		// 35 shape tiles, including both flowchart symbols, and no hidden or legacy kind among them.
		const tiles = groups.flatMap((g) => g.tiles)
		expect(tiles).toHaveLength(35)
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

describe('The palette is a side panel of tiles in family groups', () => {
	it('The Shapes group closes the palette', () => {
		const groups = paletteGroups(kinds)
		expect(groups).toHaveLength(7)
		const last = groups.at(-1)
		expect(last?.key).toBe('shapes')
		expect(last?.families).toEqual(['shape'])
		expect(last?.testId).toBe('palette-group-shapes')
		expect(last?.label).toBe('palette.family.shapes')
		expect(last?.commands).toEqual([])
		expect(last?.tiles.map((t) => t.key)).toEqual([
			'shapeOval',
			'shapeRect',
			'shapeDiamond',
			'shapeTriangle',
			'shapeStart',
			'shapeSubprocess',
		])
		expect(groups.at(-2)?.key).toBe('facilitation')
	})
})

describe('The palette offers the families of the tool set of the current page', () => {
	const tiles = (groups: ReturnType<typeof paletteGroups>) => groups.flatMap((g) => g.tiles)
	const facilitation = (groups: ReturnType<typeof paletteGroups>) =>
		groups.find((g) => g.key === 'facilitation')

	it('Hiding unFIX leaves the Common, Diagram and Presentation tools', () => {
		const groups = paletteGroups(kinds, ['common', 'diagram', 'presentation'])
		expect(groups.map((g) => g.key)).toEqual(['facilitation', 'shapes'])
		expect(groups[0]?.tiles.map((t) => t.key)).toEqual(['postIt', 'text', 'frame'])
		expect(groups[0]?.commands).toEqual(['importImage'])
		expect(tiles(groups)).toHaveLength(9)
	})

	it('Hiding Common leaves the Legend and Cards buttons after the Frame tile', () => {
		const groups = paletteGroups(kinds, ['unfix', 'diagram', 'presentation'])
		expect(tiles(groups)).toHaveLength(33)
		expect(facilitation(groups)?.tiles.map((t) => t.key)).toEqual(['frame'])
		expect(facilitation(groups)?.commands).toEqual(['legend', 'cards'])
	})

	it('Hiding Diagram removes the Shapes group', () => {
		const groups = paletteGroups(kinds, ['unfix', 'common', 'presentation'])
		expect(groups.map((g) => g.key)).toEqual([
			'baseTurf',
			'crew',
			'forum',
			'person',
			'annotation',
			'facilitation',
		])
		expect(tiles(groups)).toHaveLength(29)
	})

	it('Hiding Presentation removes the Frame tile', () => {
		const groups = paletteGroups(kinds, ['unfix', 'common', 'diagram'])
		expect(tiles(groups)).toHaveLength(34)
		expect(facilitation(groups)?.tiles.map((t) => t.key)).toEqual(['postIt', 'text'])
		expect(facilitation(groups)?.commands).toEqual(['legend', 'cards', 'importImage'])
	})

	it('All four families can be hidden', () => {
		expect(paletteGroups(kinds, [])).toEqual([])
	})
})

describe('A reader is offered no creation tool', () => {
	it('A reader keeps the Legend and Cards buttons', () => {
		for (const offered of [[], ['unfix', 'common', 'diagram', 'presentation']] as const) {
			const groups = paletteGroups(kinds, offered, { reader: true })
			expect(groups.map((g) => g.key)).toEqual(['facilitation'])
			expect(groups[0]?.tiles).toEqual([])
			expect(groups[0]?.commands).toEqual(['legend', 'cards'])
		}
	})
})

describe('A reader keeps what it reads and moves with', () => {
	it('A guest keeps the Legend and Cards buttons its tool set offers', () => {
		const commandsOf = (offered: Parameters<typeof paletteGroups>[1]) =>
			paletteGroups(kinds, offered).find((g) => g.key === 'facilitation')?.commands ?? []
		expect(commandsOf(['unfix'])).toEqual(expect.arrayContaining(['legend', 'cards']))
		expect(commandsOf(['common'])).not.toContain('legend')
		expect(commandsOf(['common'])).not.toContain('cards')
	})
})
