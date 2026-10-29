import type { ShapeDef } from '../core-pkg/board'

/**
 * The six groups of the palette, in their order (spec `icon-toolbar`, palette-reorg design D2,
 * investment-stars design D6; teaming-options design D6, the Teaming Options join the Annotations
 * group). The grouping is a view of the page: the definitions keep their `family` and their layer order,
 * and a group lists the families it draws, in that order. The laser pointer is a page mode and has
 * no tile.
 */
export type PaletteGroupKey = 'baseTurf' | 'forum' | 'crew' | 'note' | 'person' | 'annotation'

export interface PaletteGroup {
	key: PaletteGroupKey
	/** The families whose definitions the group holds, in the order of the table. */
	families: readonly ShapeDef['family'][]
	/** The `data-testid` of the group in the page. */
	testId: string
	/** The key of the name of the group in the dictionaries. */
	label: string
	/** The visible kinds of the group, in the order of the table. */
	tiles: ShapeDef[]
}

const GROUPS: readonly Omit<PaletteGroup, 'tiles'>[] = [
	{
		key: 'baseTurf',
		families: ['base', 'turf'],
		testId: 'palette-group-base-turf',
		label: 'palette.family.baseTurf',
	},
	{
		key: 'forum',
		families: ['forum'],
		testId: 'palette-group-forum',
		label: 'palette.family.forum',
	},
	{ key: 'crew', families: ['crew'], testId: 'palette-group-crew', label: 'palette.family.crew' },
	{ key: 'note', families: ['note'], testId: 'palette-group-note', label: 'palette.family.note' },
	{
		key: 'person',
		families: ['person'],
		testId: 'palette-group-person',
		label: 'palette.family.person',
	},
	{
		key: 'annotation',
		families: ['annotation', 'teaming'],
		testId: 'palette-group-annotation',
		label: 'palette.family.annotation',
	},
]

/**
 * The six groups of the palette and the kinds each one draws: every kind the palette shows
 * (`inPalette`) that is not a legacy kind (a kind kept only for the files written before it). A
 * pure function, so that a unit test checks the composition without a browser.
 */
export function paletteGroups(definitions: readonly ShapeDef[]): PaletteGroup[] {
	const visible = definitions.filter((definition) => definition.inPalette && !definition.legacy)
	return GROUPS.map((group) => ({
		...group,
		tiles: visible.filter((definition) => group.families.includes(definition.family)),
	}))
}
