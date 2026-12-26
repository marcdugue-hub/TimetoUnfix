import { describe, expect, it, vi } from 'vitest'
import { type DragPointer, PaletteDragController } from './drag'

/** A pointer of the given type at a client point, no modifier. */
function at(x: number, y: number, pointerType = 'mouse'): DragPointer {
	return {
		pointerType,
		clientX: x,
		clientY: y,
		shiftKey: false,
		altKey: false,
		ctrlKey: false,
		metaKey: false,
	}
}

function controller() {
	const onMove = vi.fn()
	const onDrop = vi.fn()
	const onCancel = vi.fn()
	const drag = new PaletteDragController({ distance: 4, onMove, onDrop, onCancel })
	return { drag, onMove, onDrop, onCancel }
}

/** Presses at the origin and moves 40 pixels to the right, one pixel at a time. */
function drag40(drag: PaletteDragController, pointerType: string): void {
	drag.press('crewBar', at(0, 0, pointerType))
	for (let x = 1; x <= 40; x++) drag.move(at(x, 0, pointerType))
}

describe('Only a mouse or a pen drags a tile', () => {
	it('A finger moved from a tile creates nothing', () => {
		const { drag, onMove, onDrop } = controller()
		drag40(drag, 'touch')
		drag.release(at(40, 0, 'touch'))
		expect(onMove).not.toHaveBeenCalled()
		expect(onDrop).not.toHaveBeenCalled()
		// The tap's click still reaches the tile and arms its tool.
		expect(drag.swallowClick()).toBe(false)
	})

	it('A pen drags a tile like a mouse', () => {
		const { drag, onMove, onDrop } = controller()
		drag.press('crewBar', at(0, 0, 'pen'))
		drag.move(at(3, 0, 'pen'))
		expect(onMove).not.toHaveBeenCalled()
		expect(drag.dragging()).toBe(false)
		drag.move(at(4, 0, 'pen'))
		expect(drag.dragging()).toBe(true)
		expect(onMove).toHaveBeenCalledTimes(1)
		for (let x = 5; x <= 40; x++) drag.move(at(x, 0, 'pen'))
		drag.release(at(40, 0, 'pen'))
		expect(onDrop).toHaveBeenCalledTimes(1)
		expect(onDrop.mock.calls[0]?.[0]).toBe('crewBar')
		expect(onDrop.mock.calls[0]?.[1]).toMatchObject({ clientX: 40, clientY: 0 })
		expect(drag.dragging()).toBe(false)
	})
})

describe('A palette tile can be dragged onto the board', () => {
	it('A short press on a tile still arms its tool — under the distance the click is kept', () => {
		const { drag, onMove, onDrop } = controller()
		drag.press('postIt', at(10, 10))
		drag.move(at(12, 10))
		drag.move(at(12.5, 12))
		drag.release(at(12, 10))
		expect(onMove).not.toHaveBeenCalled()
		expect(onDrop).not.toHaveBeenCalled()
		expect(drag.swallowClick()).toBe(false)
		// The distance itself starts a drag: the threshold is the core's 4 pixels, not more.
		drag.press('postIt', at(10, 10))
		drag.move(at(14, 10))
		expect(onMove).toHaveBeenCalledTimes(1)
	})

	it('A tile dropped on the board creates its element — the click after a drag is swallowed', () => {
		const { drag, onDrop } = controller()
		drag40(drag, 'mouse')
		drag.release(at(40, 0))
		expect(onDrop).toHaveBeenCalledTimes(1)
		expect(drag.swallowClick()).toBe(true)
		// Only the one click that follows the release.
		expect(drag.swallowClick()).toBe(false)
	})
})

describe('A drag that does not end on the board creates nothing', () => {
	it('Escape cancels the drag — the release after Escape drops nothing', () => {
		const { drag, onDrop, onCancel } = controller()
		drag40(drag, 'mouse')
		expect(drag.escape()).toBe(true)
		expect(onCancel).toHaveBeenCalledTimes(1)
		expect(drag.dragging()).toBe(false)
		drag.move(at(60, 0))
		drag.release(at(60, 0))
		expect(onDrop).not.toHaveBeenCalled()
	})
})
