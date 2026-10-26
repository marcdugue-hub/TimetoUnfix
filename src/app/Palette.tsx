import type { ShapeDef } from '../core-pkg/board'
import type { Key } from '../i18n'
import { IconButton, UiIcon } from './IconButton'
import { paletteGroups } from './paletteGroups'
import { Tile } from './Tile'

interface Props {
	t: (key: Key) => string
	/** The defined kinds, in layer order: the palette follows the table. */
	definitions: readonly ShapeDef[]
	/** The armed tool, if any. */
	tool: string | null
	onTool: (kind: string) => void
	/** The laser pointer mode, a state of the page, not a kind (`laser-pointer`). */
	laser: boolean
	onLaser: (on: boolean) => void
}

/**
 * The palette: a panel along the left edge with one tile per kind the palette shows and no text,
 * in five groups — Base and Turf, Forums, Crews, Notes, Avatars — and the laser pointer tile in a
 * group of its own at the end (spec `icon-toolbar`, palette-reorg design D2). The groups come from
 * `paletteGroups` and their tiles from the table, never from the key of a kind; a kind reached from
 * the toolbar of its shape, and a legacy kind kept only for old files, have no tile.
 */
export function Palette({ t, definitions, tool, onTool, laser, onLaser }: Props) {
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
								<Tile def={def} />
							</IconButton>
						))}
					</fieldset>
				),
			)}
			<fieldset
				className="palette-group"
				aria-label={t('palette.family.laser')}
				data-testid="palette-group-laser"
			>
				<IconButton
					className="tile"
					label={t('toolbar.laser')}
					testId="laser-tile"
					pressed={laser}
					placement="right"
					data-laser-tile=""
					onClick={() => onLaser(!laser)}
				>
					<UiIcon name="ui-laser" />
				</IconButton>
			</fieldset>
		</section>
	)
}
