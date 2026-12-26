/**
 * The drag of a palette tile (change `palette-drag-drop`, design D4): a press on a tile that moves
 * the drag distance of the board becomes a drag; under it, it stays the click of the tile. Pure
 * logic, no React and no import from the core, so that the gesture is tested without a browser.
 */

/** What the controller reads of a pointer event. */
export interface DragPointer {
	pointerType: string
	clientX: number
	clientY: number
	shiftKey: boolean
	altKey: boolean
	ctrlKey: boolean
	metaKey: boolean
}

export interface PaletteDragCallbacks {
	/** The drag distance, in screen pixels (the core's). */
	distance: number
	/** The pointer moved with a tile dragged. */
	onMove: (kind: string, pointer: DragPointer) => void
	/** The pointer was released with a tile dragged. */
	onDrop: (kind: string, pointer: DragPointer) => void
	/** The drag was cancelled (Escape, lost capture). */
	onCancel: () => void
}

export class PaletteDragController {
	readonly callbacks: PaletteDragCallbacks

	constructor(callbacks: PaletteDragCallbacks) {
		this.callbacks = callbacks
	}

	/** A press on the tile of `kind`; true when the controller follows the pointer. */
	press(_kind: string, _pointer: DragPointer): boolean {
		return false
	}

	move(_pointer: DragPointer): void {}

	release(_pointer: DragPointer): void {}

	/** Escape: true when a drag was cancelled. */
	escape(): boolean {
		return false
	}

	/** The capture of the pointer was lost: the drag ends with nothing dropped. */
	lost(): void {}

	/** A drag is running. */
	dragging(): boolean {
		return false
	}

	/** True once after a drag: the click the release fires on the tile must not arm its tool. */
	swallowClick(): boolean {
		return false
	}
}
