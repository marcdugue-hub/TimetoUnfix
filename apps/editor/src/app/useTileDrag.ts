import { type PointerEvent, useEffect, useRef } from 'react'
import type { TileDrag } from './Palette'
import { PaletteDragController } from './palette/drag'

/**
 * The handlers that let a palette tile be dragged onto the board (change `palette-drag-drop`,
 * design D4), for `Palette.tsx`: given the kind of a tile, the pointer and click handlers of its
 * button; none when the palette is given no drag.
 */
export function useTileDrag(drag: TileDrag | undefined) {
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
	return (kind: string) =>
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
}
