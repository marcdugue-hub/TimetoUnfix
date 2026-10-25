import type { ShapeDef } from '../core-pkg/board'
import type { Key } from '../i18n'
import { IconButton, UiIcon } from './IconButton'
import { Tile } from './Tile'

const FAMILIES = ['base', 'forum', 'turf', 'crew', 'person', 'note'] as const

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
 * The palette: a panel along the left edge with one tile per kind and no text, grouped by family
 * (Base, Forum, Turf, Crew, Avatar, Post-it) with a line between families. The groups come from the
 * `family` of the definitions and the order from the table, never from the key of a kind. The last
 * group holds the laser pointer tile, which the page builds because it is not a kind (design D5).
 */
export function Palette({ t, definitions, tool, onTool, laser, onLaser }: Props) {
	return (
		<section className="palette" data-testid="palette" aria-label={t('toolbar.palette')}>
			{FAMILIES.map((family) => {
				const kinds = definitions.filter((d) => d.family === family)
				if (kinds.length === 0) return null
				return (
					<fieldset
						key={family}
						className="palette-group"
						aria-label={t(`palette.family.${family}`)}
						data-testid={`palette-group-${family}`}
					>
						{kinds.map((def) => (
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
				)
			})}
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
