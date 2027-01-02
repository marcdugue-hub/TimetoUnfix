import { useEffect, useState } from 'react'
import type { PointerCamera } from './CursorLayer'
import { type DrawnHold, HoldBadge } from './HoldBadge'

/** An element another participant holds: its id, the holder's name, the badge label, the colour. */
export interface Hold {
	id: string
	name: string
	label: string
	color: string
}

/** A box of the board, in document units. */
interface Box {
	x: number
	y: number
	w: number
	h: number
}

interface Props {
	holds: readonly Hold[]
	/** The box of an element on the current page, or null when it is not drawn. */
	boxOf: (id: string) => Box | null
	camera: () => PointerCamera
	/** Called at each change of the board (camera or elements), to place the badges again. */
	subscribeBoard: (listener: () => void) => () => void
}

/** The badges of `holds`, above the top-right corner of each element's box on the screen. */
function placed(
	holds: readonly Hold[],
	boxOf: (id: string) => Box | null,
	camera: PointerCamera,
): DrawnHold[] {
	return holds.flatMap((hold) => {
		const box = boxOf(hold.id)
		if (!box) return []
		return [
			{
				...hold,
				sx: (box.x + box.w - camera.x) * camera.zoom,
				sy: (box.y - camera.y) * camera.zoom,
			},
		]
	})
}

/**
 * The locks over the elements the others hold (change `presence`, design D7), placed on their own
 * at most once per frame when the camera or an element moves, so that a pan renders no board page
 * (change `online-pan-fluidity`, design D4).
 */
export function HoldLayer({ holds, boxOf, camera, subscribeBoard }: Props) {
	const [drawn, setDrawn] = useState<DrawnHold[]>(() => placed(holds, boxOf, camera()))
	useEffect(() => {
		let frame: number | null = null
		const draw = () => {
			frame = null
			setDrawn(placed(holds, boxOf, camera()))
		}
		draw()
		const off = subscribeBoard(() => {
			if (frame === null) frame = requestAnimationFrame(draw)
		})
		return () => {
			off()
			if (frame !== null) cancelAnimationFrame(frame)
		}
	}, [holds, boxOf, camera, subscribeBoard])
	return (
		<>
			{drawn.map((hold) => (
				<HoldBadge key={hold.id} hold={hold} />
			))}
		</>
	)
}
