import { type ComponentProps, type PointerEvent, type Ref, useEffect, useRef } from 'react'
import type { ShapeDef, Stage, ToolFamily } from '../core-pkg/board'
import type { Key } from '../i18n'
import { IconButton, UiIcon } from './IconButton'
import { type DragPointer, PaletteDragController } from './palette/drag'
import { type PaletteCommandId, paletteGroups } from './paletteGroups'
import { Tile } from './Tile'

interface Props {
	t: (key: Key) => string
	/** The defined kinds, in layer order: the palette follows the table. */
	definitions: readonly ShapeDef[]
	/** The lifecycle stages: the badge tile shows the first one. */
	stages: readonly Stage[]
	/** The armed tool, if any. */
	tool: string | null
	/**
	 * The tool families the current page offers (change `page-tool-sets`, design D4): the palette
	 * draws only their tiles and buttons, and nothing when no group remains.
	 */
	offered: readonly ToolFamily[]
	/**
	 * A confirmed reader of an online board: no group, so no palette, whatever is offered (change
	 * `reader-palette-empty`).
	 */
	reader?: boolean
	onTool: (kind: string) => void
	/** The Legend button: inserts the legend or finds it. A command, never a pressed tile. */
	onLegend: () => void
	/** The Cards button: opens the cards dialog. A command too, never a pressed tile. */
	onCards: () => void
	/** The Import image button: asks the host for image files. A command too, never a pressed tile. */
	onImportImage: () => void
	cardsButtonRef?: Ref<HTMLButtonElement>
	/**
	 * The drag of a tile onto the board (change `palette-drag-drop`, design D4): the drag distance
	 * of the core, and the moves, the release and the cancel of a drag. Absent, a tile only arms.
	 */
	drag?: TileDrag
}

/** What the palette reports of a tile dragged onto the board. */
export interface TileDrag {
	/** The drag distance, in screen pixels (the core's). */
	distance: number
	onMove: (kind: string, pointer: DragPointer) => void
	onDrop: (kind: string, pointer: DragPointer) => void
	onCancel: () => void
}

/** What the palette needs to draw one command button. */
interface Command {
	testId: string
	label: Key
	icon: ComponentProps<typeof UiIcon>['name']
	onClick: () => void
	ref?: Ref<HTMLButtonElement>
}

/**
 * The palette: a panel along the left edge with one tile per kind the palette shows and no text,
 * in groups — Base and Turf, Crews, Forums, Avatars, Annotations, Facilitation tools (spec
 * `icon-toolbar`, change `palette-order`). The groups come from `paletteGroups` (their tiles from
 * the table, never from the key of a kind, then their commands); a kind reached from the toolbar
 * of its shape, and a legacy kind kept only for old files, have no tile. The laser pointer is a page mode and has no tile here: its toggle is in the
 * zoom cluster (change `top-bar-split`, design D5).
 */
export function Palette({
	t,
	definitions,
	stages,
	tool,
	offered,
	reader = false,
	onTool,
	onLegend,
	onCards,
	onImportImage,
	cardsButtonRef,
	drag,
}: Props) {
	// The drag of a tile: plain state in a ref, so that no pointer move renders the palette.
	const dragRef = useRef(drag)
	dragRef.current = drag
	const controllerRef = useRef<PaletteDragController | null>(null)
	const controller = () => {
		controllerRef.current ??= new PaletteDragController({
			get distance() {
				return dragRef.current?.distance ?? Number.POSITIVE_INFINITY
			},
			onMove: (kind, pointer) => dragRef.current?.onMove(kind, pointer),
			onDrop: (kind, pointer) => dragRef.current?.onDrop(kind, pointer),
			onCancel: () => dragRef.current?.onCancel(),
		})
		return controllerRef.current
	}
	// Escape during a drag cancels it, before the board's own Escape (capture phase, stopped), so
	// that the tool and the selection stay as they were (design D4).
	const escapeRef = useRef<((e: KeyboardEvent) => void) | null>(null)
	const listenEscape = (on: boolean) => {
		if (escapeRef.current) window.removeEventListener('keydown', escapeRef.current, true)
		escapeRef.current = null
		if (!on) return
		const listener = (e: KeyboardEvent) => {
			if (e.key !== 'Escape' || !controller().escape()) return
			e.preventDefault()
			e.stopPropagation()
		}
		escapeRef.current = listener
		window.addEventListener('keydown', listener, true)
	}
	// A palette taken away during a drag leaves no listener behind.
	useEffect(
		() => () => {
			if (escapeRef.current) window.removeEventListener('keydown', escapeRef.current, true)
		},
		[],
	)
	// The handlers of a tile: the pointer is captured, so that the moves and the release outside
	// the window still arrive; the click a captured release fires on the tile after a drag is
	// swallowed, so that it arms no tool.
	const tileHandlers = (kind: string) =>
		drag
			? {
					onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
						if (e.button !== 0) return
						if (!controller().press(kind, e)) return
						e.currentTarget.setPointerCapture(e.pointerId)
						listenEscape(true)
					},
					onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
						controller().move(e)
						// The captured pointer shows the cursor of the tile: a copy while dragging.
						e.currentTarget.style.cursor = controller().dragging() ? 'copy' : ''
					},
					onPointerUp: (e: PointerEvent<HTMLButtonElement>) => {
						controller().release(e)
						e.currentTarget.style.cursor = ''
						listenEscape(false)
						// A release that fires no click leaves no swallow behind for a later click.
						setTimeout(() => controller().swallowClick(), 0)
					},
					onLostPointerCapture: (e: PointerEvent<HTMLButtonElement>) => {
						controller().lost()
						e.currentTarget.style.cursor = ''
						listenEscape(false)
					},
					onClickCapture: (e: { preventDefault(): void; stopPropagation(): void }) => {
						if (!controller().swallowClick()) return
						e.preventDefault()
						e.stopPropagation()
					},
				}
			: {}
	// The commands of the groups: the Legend button inserts the legend or finds it (its name is the
	// name of the legend kind, spec `legend` design D6); the Cards button opens the cards dialog
	// (spec `unfix-cards`); the Import image button opens the chooser of the host (spec `image-import`).
	const commands: Record<PaletteCommandId, Command> = {
		legend: {
			testId: 'palette-legend',
			label: 'kind.legend',
			icon: 'ui-legend',
			onClick: onLegend,
		},
		cards: {
			testId: 'palette-cards',
			label: 'toolbar.cards',
			icon: 'ui-cards',
			onClick: onCards,
			ref: cardsButtonRef,
		},
		importImage: {
			testId: 'palette-import-image',
			label: 'toolbar.importImage',
			icon: 'ui-import-image',
			onClick: onImportImage,
		},
	}
	const groups = paletteGroups(definitions, offered, { reader })
	// A palette left with no group is not drawn at all (spec `icon-toolbar`).
	if (groups.length === 0) return null
	return (
		<section className="palette" data-testid="palette" aria-label={t('toolbar.palette')}>
			{groups.map((group) =>
				group.tiles.length === 0 && group.commands.length === 0 ? null : (
					<fieldset
						key={group.key}
						className="palette-group"
						aria-label={t(group.label as Key)}
						data-testid={group.testId}
					>
						{group.tiles.map((def) => (
							<IconButton
								key={def.key}
								className="tile"
								label={t(def.nameKey as Key)}
								testId={`palette-${def.key}`}
								pressed={tool === def.key}
								placement="right"
								onClick={() => onTool(def.key)}
								{...tileHandlers(def.key)}
							>
								<Tile def={def} stages={stages} />
							</IconButton>
						))}
						{group.commands.map((id) => {
							// A command and not a tile: it arms no tool and is never pressed.
							const command = commands[id]
							return (
								<IconButton
									key={id}
									ref={command.ref}
									className="tile"
									label={t(command.label)}
									testId={command.testId}
									placement="right"
									onClick={command.onClick}
								>
									<UiIcon name={command.icon} size={24} />
								</IconButton>
							)
						})}
					</fieldset>
				),
			)}
		</section>
	)
}
