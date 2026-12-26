import { type RefObject, useEffect, useRef } from 'react'
import type { Key } from '../../i18n'
import { type LaserHand, LaserPointer } from './LaserPointer'

interface Props {
	t: (key: Key) => string
	/** The board area the overlay covers. */
	area: RefObject<HTMLElement | null>
	/** A press outside the board that is not the laser tile's leaves the mode. */
	onLeave: () => void
	/** Hands the running pointer to the page, and nothing when the mode ends. */
	onPointer: (pointer: LaserPointer | null) => void
	/** The temporary Hand of the board, which takes Space and its presses first. */
	hand?: LaserHand
}

/**
 * The layer of the laser pointer mode (change `new-document-laser`, design D6 and D9): the canvas
 * over the board area, which takes no pointer events, and the hint at the bottom left. It exists
 * only while the mode is on, so its effect is the whole life of the mode: the drawing and the
 * listeners start when it mounts and stop when it unmounts, and nothing keeps running after that.
 */
export function LaserLayer({ t, area, onLeave, onPointer, hand }: Props) {
	const canvas = useRef<HTMLCanvasElement>(null)

	useEffect(() => {
		const target = canvas.current
		const boardArea = area.current
		if (!target || !boardArea) return
		const pointer = new LaserPointer({ area: boardArea, canvas: target, onLeave, hand })
		onPointer(pointer)
		return () => {
			pointer.stop()
			onPointer(null)
		}
	}, [area, onLeave, onPointer, hand])

	return (
		<>
			<canvas ref={canvas} className="laser-overlay" data-testid="laser-overlay" />
			<p className="laser-hint" data-testid="laser-hint" role="status">
				{t('laser.hint')}
			</p>
		</>
	)
}
