import type { ShapeDef } from '../core-pkg/board'
import type { Key } from '../i18n'
import { IconButton } from './IconButton'
import { Tile } from './Tile'

const FAMILIES = ['base', 'forum', 'turf', 'crew', 'person', 'note'] as const

interface Props {
	t: (key: Key) => string
	/** The defined kinds, in layer order: the palette follows the table. */
	definitions: readonly ShapeDef[]
	/** The armed tool, if any. */
	tool: string | null
	onTool: (kind: string) => void
}

/**
 * The palette: a panel along the left edge with one tile per kind and no text, grouped by family
 * (Base, Forum, Turf, Crew, Avatar, Post-it) with a line between families. The groups come from the
 * `family` of the definitions and the order from the table, never from the key of a kind.
 */
export function Palette({ t, definitions, tool, onTool }: Props) {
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
		</section>
	)
}
