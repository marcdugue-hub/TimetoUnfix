import type { ShapeDef, ToolFamily } from '../core-pkg/board'

/**
 * The groups of the palette, in their order: Bases and Turfs, Crews, Forums, Avatars, Annotations,
 * Facilitation tools, Shapes (spec `icon-toolbar`, change `palette-order`, issue #127; the Shapes
 * group comes from change `shapes-core`). The grouping is a
 * view of the page: the definitions keep their `family` and their layer order, and a group lists
 * the families it draws, in that order, then the commands (buttons) it holds. The laser pointer is
 * a page mode and has no tile. A new group is one more row of `GROUPS`.
 */
export type PaletteGroupKey =
	| 'baseTurf'
	| 'crew'
	| 'forum'
	| 'person'
	| 'annotation'
	| 'facilitation'
	| 'shapes'

/** A button of the palette that arms no tool: it runs a command (spec `legend`, `unfix-cards`, `image-import`). */
export type PaletteCommandId = 'legend' | 'cards' | 'importImage'

export interface PaletteGroup {
	key: PaletteGroupKey
	/** The families whose definitions the group holds, in the order of the table. */
	families: readonly ShapeDef['family'][]
	/** The `data-testid` of the group in the page. */
	testId: string
	/** The key of the name of the group in the dictionaries. */
	label: string
	/** The commands of the group, drawn after its tiles, in order. */
	commands: readonly PaletteCommandId[]
	/** The visible kinds of the group, family by family, each in the order of the table. */
	tiles: ShapeDef[]
}

const GROUPS: readonly Omit<PaletteGroup, 'tiles'>[] = [
	{
		key: 'baseTurf',
		families: ['base', 'turf'],
		testId: 'palette-group-base-turf',
		label: 'palette.family.baseTurf',
		commands: [],
	},
	{
		key: 'crew',
		families: ['crew'],
		testId: 'palette-group-crew',
		label: 'palette.family.crew',
		commands: [],
	},
	{
		key: 'forum',
		families: ['forum'],
		testId: 'palette-group-forum',
		label: 'palette.family.forum',
		commands: [],
	},
	{
		key: 'person',
		families: ['person'],
		testId: 'palette-group-person',
		label: 'palette.family.person',
		commands: [],
	},
	{
		key: 'annotation',
		families: ['annotation', 'teaming'],
		testId: 'palette-group-annotation',
		label: 'palette.family.annotation',
		commands: [],
	},
	{
		key: 'facilitation',
		// The Frame tile after the Post-it and the Text tiles (change `frames`, design D14).
		families: ['note', 'frame'],
		testId: 'palette-group-facilitation',
		label: 'palette.family.facilitation',
		commands: ['legend', 'cards', 'importImage'],
	},
	// The four free shapes, after the facilitation tools (change `shapes-core`, design D8).
	{
		key: 'shapes',
		families: ['shape'],
		testId: 'palette-group-shapes',
		label: 'palette.family.shapes',
		commands: [],
	},
]

/**
 * The groups of the palette and the kinds each one draws: every kind the palette shows
 * (`inPalette`) that is not a legacy kind (a kind kept only for the files written before it). A
 * pure function, so that a unit test checks the composition without a browser.
 */
export function paletteGroups(
	definitions: readonly ShapeDef[],
	_offered?: readonly ToolFamily[],
	_options?: { reader?: boolean },
): PaletteGroup[] {
	const visible = definitions.filter((definition) => definition.inPalette && !definition.legacy)
	return GROUPS.map((group) => ({
		...group,
		tiles: group.families.flatMap((family) =>
			visible.filter((definition) => definition.family === family),
		),
	}))
}
