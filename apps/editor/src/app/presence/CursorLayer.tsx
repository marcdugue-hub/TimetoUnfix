import { useEffect, useState } from 'react'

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

/** A participant whose pointer may be drawn: its id, name and colour. */
export interface PointerOwner {
	id: string
	label: string
	color: string
}

/** Where the pointers of the others are now, by participant (the map of the online client). */
export type PointerPositions = ReadonlyMap<string, { page: string; x: number; y: number }>

/** The camera of the board: the board point at the top left of the area, and the zoom. */
export interface PointerCamera {
	x: number
	y: number
	zoom: number
}

interface Props {
	/** The others whose pointers may be shown (never the user). */
	owners: readonly PointerOwner[]
	/** The page the user is on: a pointer on another page is not shown. */
	page: string
	/** The current positions, and a subscription to their changes. */
	positions: () => PointerPositions
	subscribePositions: (listener: () => void) => () => void
	/** The current camera, and a subscription to its changes. */
	camera: () => PointerCamera
	subscribeCamera: (listener: () => void) => () => void
}

/** The arrow of a pointer, its tip at the origin, at a constant screen size. */
const ARROW = 'M0 0 L0 16 L4.5 12 L7.5 19 L10 18 L7 11 L12.5 11 Z'

/** The pointers of `owners` on `page`, placed on the screen with `camera`. */
function placed(
	owners: readonly PointerOwner[],
	page: string,
	positions: PointerPositions,
	camera: PointerCamera,
): DrawnPointer[] {
	return owners.flatMap((owner) => {
		const at = positions.get(owner.id)
		if (!at || at.page !== page) return []
		return [
			{
				...owner,
				x: at.x,
				y: at.y,
				sx: (at.x - camera.x) * camera.zoom,
				sy: (at.y - camera.y) * camera.zoom,
			},
		]
	})
}

/**
 * The pointers of the other participants of an online board (change `presence`, design D7): an
 * overlay over the board area that takes no pointer events, one arrow and a label per pointer in
 * the participant's colour, at a constant size whatever the zoom. It follows the positions and the
 * camera on its own, at most once per frame, so that neither renders the board page (change
 * `online-pan-fluidity`, design D4).
 */
export function CursorLayer({
	owners,
	page,
	positions,
	subscribePositions,
	camera,
	subscribeCamera,
}: Props) {
	const [pointers, setPointers] = useState<DrawnPointer[]>(() =>
		placed(owners, page, positions(), camera()),
	)
	useEffect(() => {
		let frame: number | null = null
		const draw = () => {
			frame = null
			setPointers(placed(owners, page, positions(), camera()))
		}
		const schedule = () => {
			if (frame === null) frame = requestAnimationFrame(draw)
		}
		draw()
		const offPositions = subscribePositions(schedule)
		const offCamera = subscribeCamera(schedule)
		return () => {
			offPositions()
			offCamera()
			if (frame !== null) cancelAnimationFrame(frame)
		}
	}, [owners, page, positions, subscribePositions, camera, subscribeCamera])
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
