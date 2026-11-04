import type { Ref } from 'react'
import type { ShapeDef, Stage } from '../core-pkg/board'
import type { Key } from '../i18n'
import { IconButton, UiIcon } from './IconButton'
import { paletteGroups } from './paletteGroups'
import { Tile } from './Tile'

interface Props {
	t: (key: Key) => string
	/** The defined kinds, in layer order: the palette follows the table. */
	definitions: readonly ShapeDef[]
	/** The lifecycle stages: the badge tile shows the first one. */
	stages: readonly Stage[]
	/** The armed tool, if any. */
	tool: string | null
	onTool: (kind: string) => void
	/** The Legend button: inserts the legend or finds it. A command, never a pressed tile. */
	onLegend: () => void
	/** The Cards button: opens the cards dialog. A command too, never a pressed tile. */
	onCards: () => void
	cardsButtonRef?: Ref<HTMLButtonElement>
}

/**
 * The palette: a panel along the left edge with one tile per kind the palette shows and no text,
 * in six groups — Base and Turf, Forums, Crews, Notes, Avatars, Annotations (spec `icon-toolbar`,
 * palette-reorg design D2, investment-stars design D6). The groups come from `paletteGroups` and their tiles from the table, never from the
 * key of a kind; a kind reached from the toolbar of its shape, and a legacy kind kept only for old
 * files, have no tile. The laser pointer is a page mode and has no tile here: its toggle is in the
 * zoom cluster (change `top-bar-split`, design D5).
 */
export function Palette({
	t,
	definitions,
	stages,
	tool,
	onTool,
	onLegend,
	onCards,
	cardsButtonRef,
}: Props) {
	return (
		<section className="palette" data-testid="palette" aria-label={t('toolbar.palette')}>
			{paletteGroups(definitions).map((group) =>
				group.tiles.length === 0 ? null : (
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
							>
								<Tile def={def} stages={stages} />
							</IconButton>
						))}
						{group.key === 'note' && (
							// A command and not a tile: it arms no tool and is never pressed. Its name is
							// the name of the legend kind (spec `legend`, design D6).
							<IconButton
								className="tile"
								label={t('kind.legend')}
								testId="palette-legend"
								placement="right"
								onClick={onLegend}
							>
								<UiIcon name="ui-legend" size={24} />
							</IconButton>
						)}
						{group.key === 'note' && (
							// The other command of the group: it opens the cards dialog (spec `unfix-cards`).
							<IconButton
								ref={cardsButtonRef}
								className="tile"
								label={t('toolbar.cards')}
								testId="palette-cards"
								placement="right"
								onClick={onCards}
							>
								<UiIcon name="ui-cards" size={24} />
							</IconButton>
						)}
					</fieldset>
				),
			)}
		</section>
	)
}
