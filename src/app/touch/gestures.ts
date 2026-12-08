/**
 * The touch tracker (spec `touch-input`, change `mobile-touch`, design D3): a pure state machine
 * that turns the touch pointers of the board into actions for the gateway. It never imports a
 * value from the core package.
 */
import type { DeviceClass } from './device'

/** The camera as the core holds it: the document point at the top left corner, and the zoom. */
export interface TouchCamera {
	x: number
	y: number
	zoom: number
}

export type TouchAction =
	/** The pointer goes to the core as a mouse press, move or release would. */
	| { type: 'forward' }
	/** A tap on the background: a press and a release at once, as a click. */
	| { type: 'click' }
	/** The camera moves by this screen displacement. */
	| { type: 'pan'; dx: number; dy: number }
	/** The camera of a pinch. */
	| { type: 'pinch'; camera: TouchCamera }
	/** The press forwarded to the core is canceled. */
	| { type: 'cancelPress' }
	| { type: 'none' }

export interface TouchContext {
	deviceClass(): DeviceClass
	/** Whether a press at this screen point lands on the background (the core's query). */
	touchesBackground(x: number, y: number): boolean
	camera(): TouchCamera
}

/** The zoom bounds of the core (5 % to 800 %). */
export const ZOOM_MIN = 0.05
export const ZOOM_MAX = 8

export class TouchTracker {
	constructor(readonly context: TouchContext) {}

	down(_id: number, _x: number, _y: number): TouchAction {
		return { type: 'forward' }
	}

	move(_id: number, _x: number, _y: number): TouchAction {
		return { type: 'forward' }
	}

	up(_id: number, _x: number, _y: number): TouchAction {
		return { type: 'forward' }
	}

	cancel(_id: number): TouchAction {
		return { type: 'forward' }
	}
}
