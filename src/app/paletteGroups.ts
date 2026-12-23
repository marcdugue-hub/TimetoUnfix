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

/** The four tool families, in their order (change `page-tool-sets`, design D1). */
const ALL_FAMILIES: readonly ToolFamily[] = ['unfix', 'common', 'diagram', 'presentation']

/**
 * The tool family of a definition family, as `ToolFamily::of` of the model (design D1): the unFIX
 * symbols, avatars and annotations in unFIX, the Post-it and the Text in Common, the free shapes
 * (and the connector) in Diagram, the Frame in Presentation.
 */
const TOOL_FAMILY: Record<ShapeDef['family'], ToolFamily> = {
	base: 'unfix',
	turf: 'unfix',
	crew: 'unfix',
	forum: 'unfix',
	person: 'unfix',
	annotation: 'unfix',
	teaming: 'unfix',
	note: 'common',
	shape: 'diagram',
	connector: 'diagram',
	frame: 'presentation',
}

/** The tool family of each command of the palette (design D4). */
const COMMAND_FAMILY: Record<PaletteCommandId, ToolFamily> = {
	legend: 'unfix',
	cards: 'unfix',
	importImage: 'common',
}

/** The commands a reader keeps, whatever the tool set: they create nothing for it. */
const READER_COMMANDS: readonly PaletteCommandId[] = ['legend', 'cards']

/**
 * The groups of the palette and the kinds each one draws: every kind the palette shows
 * (`inPalette`) that is not a legacy kind (a kind kept only for the files written before it), of a
 * tool family `offered` holds, and the commands of an offered family (change `page-tool-sets`,
 * design D4); a group left with no tile and no command is dropped. A reader gets the Legend and
 * Cards buttons alone, whatever is offered. A pure function, so that a unit test checks the
 * composition without a browser.
 */
export function paletteGroups(
	definitions: readonly ShapeDef[],
	offered: readonly ToolFamily[] = ALL_FAMILIES,
	options: { reader?: boolean } = {},
): PaletteGroup[] {
	const shown = (family: ToolFamily) => !options.reader && offered.includes(family)
	const visible = definitions.filter(
		(definition) =>
			definition.inPalette && !definition.legacy && shown(TOOL_FAMILY[definition.family]),
	)
	return GROUPS.map((group) => ({
		...group,
		commands: group.commands.filter((command) =>
			options.reader ? READER_COMMANDS.includes(command) : shown(COMMAND_FAMILY[command]),
		),
		tiles: group.families.flatMap((family) =>
			visible.filter((definition) => definition.family === family),
		),
	})).filter((group) => group.tiles.length > 0 || group.commands.length > 0)
}
