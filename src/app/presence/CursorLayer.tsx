/** One pointer to draw: its name, colour, board position and screen position in the board area. */
export interface DrawnPointer {
	id: string
	label: string
	color: string
	x: number
	y: number
	sx: number
	sy: number
}

interface Props {
	pointers: readonly DrawnPointer[]
}

/** The arrow of a pointer, its tip at the origin, at a constant screen size. */
const ARROW = 'M0 0 L0 16 L4.5 12 L7.5 19 L10 18 L7 11 L12.5 11 Z'

/**
 * The pointers of the other participants of an online board (change `presence`, design D7): an
 * overlay over the board area that takes no pointer events, one arrow and a label per pointer in
 * the participant's colour, at a constant size whatever the zoom.
 */
export function CursorLayer({ pointers }: Props) {
	return (
		<svg
			aria-hidden="true"
			style={{
				position: 'absolute',
				inset: 0,
				width: '100%',
				height: '100%',
				pointerEvents: 'none',
				overflow: 'hidden',
			}}
		>
			{pointers.map((p) => (
				<g
					key={p.id}
					aria-label={p.label}
					data-testid="presence-cursor"
					data-x={p.x}
					data-y={p.y}
					transform={`translate(${p.sx} ${p.sy})`}
				>
					<path
						d={ARROW}
						data-part="arrow"
						style={{ fill: p.color }}
						stroke="#fff"
						strokeWidth={1.2}
					/>
					<rect
						x={12}
						y={18}
						rx={4}
						height={18}
						width={p.label.length * 7 + 10}
						style={{ fill: p.color }}
					/>
					<text x={17} y={31} fill="#fff" style={{ font: '600 12px system-ui, sans-serif' }}>
						{p.label}
					</text>
				</g>
			))}
		</svg>
	)
}
