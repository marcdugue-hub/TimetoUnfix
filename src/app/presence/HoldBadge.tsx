import { UiIcon } from '../IconButton'

/** One held element to mark: the holder's name, its colour, the screen point of the box corner. */
export interface DrawnHold {
	id: string
	label: string
	name: string
	color: string
	/** The top-right corner of the element's box, in the board area. */
	sx: number
	sy: number
}

/**
 * The lock over an element another participant holds (change `presence`, design D7): a pill above
 * the top-right corner of the element's box, the lock pictogram and the holder's name, in the
 * holder's colour, named "Selected by <name>". It is not the owner's padlock of `shape-lock`.
 */
export function HoldBadge({ hold }: { hold: DrawnHold }) {
	return (
		<div
			role="img"
			aria-label={hold.label}
			data-testid="presence-hold"
			style={{
				position: 'absolute',
				left: hold.sx,
				top: hold.sy,
				transform: 'translate(-100%, -100%) translateY(-4px)',
				display: 'flex',
				alignItems: 'center',
				gap: 4,
				padding: '2px 8px 2px 6px',
				borderRadius: 999,
				background: hold.color,
				color: '#fff',
				font: '600 12px system-ui, sans-serif',
				whiteSpace: 'nowrap',
				pointerEvents: 'none',
			}}
		>
			<UiIcon name="ui-lock" size={14} />
			<span aria-hidden="true">{hold.name}</span>
		</div>
	)
}
