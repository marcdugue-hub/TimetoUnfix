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
	/** The tile pressed and where, while the pointer is followed. */
	private pressed: { kind: string; x: number; y: number } | null = null
	private running = false
	private swallow = false

	constructor(callbacks: PaletteDragCallbacks) {
		this.callbacks = callbacks
	}

	/** A press on the tile of `kind`; true when the controller follows the pointer. */
	press(kind: string, pointer: DragPointer): boolean {
		// A finger never drags a tile: its tap stays the click that arms the tool (design D6).
		if (pointer.pointerType === 'touch') return false
		this.pressed = { kind, x: pointer.clientX, y: pointer.clientY }
		this.running = false
		this.swallow = false
		return true
	}

	move(pointer: DragPointer): void {
		const pressed = this.pressed
		if (!pressed) return
		if (!this.running) {
			const far = Math.hypot(pointer.clientX - pressed.x, pointer.clientY - pressed.y)
			if (far < this.callbacks.distance) return
			this.running = true
		}
		this.callbacks.onMove(pressed.kind, pointer)
	}

	release(pointer: DragPointer): void {
		const pressed = this.pressed
		this.pressed = null
		if (!pressed || !this.running) return
		this.running = false
		this.swallow = true
		this.callbacks.onDrop(pressed.kind, pointer)
	}

	/** Escape: true when a drag was cancelled. */
	escape(): boolean {
		if (!this.running) return false
		this.cancel()
		return true
	}

	/** The capture of the pointer was lost: the drag ends with nothing dropped. */
	lost(): void {
		if (this.running) this.cancel()
		this.pressed = null
	}

	/** A drag is running. */
	dragging(): boolean {
		return this.running
	}

	/** True once after a drag: the click the release fires on the tile must not arm its tool. */
	swallowClick(): boolean {
		const swallow = this.swallow
		this.swallow = false
		return swallow
	}

	/** Ends a running drag with nothing dropped; the click the release fires is swallowed. */
	private cancel(): void {
		this.running = false
		this.pressed = null
		this.swallow = true
		this.callbacks.onCancel()
	}
}
