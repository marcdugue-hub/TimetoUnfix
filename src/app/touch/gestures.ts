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

/** A tap that moved less than this (screen pixels) on the background is a click. */
const TAP_SLOP = 4

interface Finger {
	id: number
	x: number
	y: number
}

/** The pinch as it was when the second finger landed. */
interface PinchStart {
	camera: TouchCamera
	distance: number
	/** The document point under the midpoint of the fingers. */
	anchor: { x: number; y: number }
}

type State =
	| { kind: 'idle' }
	/** One finger whose press went to the core. */
	| { kind: 'forwarded'; finger: Finger }
	/** One finger that moves the camera; `moved` once it went past the tap slop. */
	| { kind: 'panning'; finger: Finger; start: Finger; moved: boolean }
	| { kind: 'pinching'; fingers: [Finger, Finger]; start: PinchStart }
	/** One of two fingers lifted: nothing until the last one lifts. */
	| { kind: 'ended'; fingers: number[] }

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const distance = (a: Finger, b: Finger) => Math.hypot(a.x - b.x, a.y - b.y)
const midpoint = (a: Finger, b: Finger) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

export class TouchTracker {
	private state: State = { kind: 'idle' }
	/** The finger whose press went to the core: its release is forwarded whatever happens. */
	private forwardedId: number | null = null

	constructor(readonly context: TouchContext) {}

	down(id: number, x: number, y: number): TouchAction {
		const finger = { id, x, y }
		const s = this.state
		if (s.kind === 'idle') {
			if (this.context.deviceClass() !== 'phone' && !this.context.touchesBackground(x, y)) {
				this.state = { kind: 'forwarded', finger }
				this.forwardedId = id
				return { type: 'forward' }
			}
			this.state = { kind: 'panning', finger, start: finger, moved: false }
			return { type: 'none' }
		}
		if (s.kind === 'forwarded' || s.kind === 'panning') {
			const first = s.finger
			const camera = this.context.camera()
			const m = midpoint(first, finger)
			this.state = {
				kind: 'pinching',
				fingers: [first, finger],
				start: {
					camera,
					distance: Math.max(1, distance(first, finger)),
					anchor: { x: camera.x + m.x / camera.zoom, y: camera.y + m.y / camera.zoom },
				},
			}
			return s.kind === 'forwarded' ? { type: 'cancelPress' } : { type: 'none' }
		}
		return { type: 'none' }
	}

	move(id: number, x: number, y: number): TouchAction {
		const s = this.state
		if (s.kind === 'forwarded') return s.finger.id === id ? { type: 'forward' } : { type: 'none' }
		if (s.kind === 'panning' && s.finger.id === id) {
			const dx = x - s.finger.x
			const dy = y - s.finger.y
			s.finger = { id, x, y }
			if (Math.hypot(x - s.start.x, y - s.start.y) > TAP_SLOP) s.moved = true
			return { type: 'pan', dx, dy }
		}
		if (s.kind === 'pinching') {
			const i = s.fingers.findIndex((f) => f.id === id)
			if (i < 0) return { type: 'none' }
			s.fingers[i] = { id, x, y }
			const [a, b] = s.fingers
			const zoom = clamp(
				(s.start.camera.zoom * distance(a, b)) / s.start.distance,
				ZOOM_MIN,
				ZOOM_MAX,
			)
			const m = midpoint(a, b)
			return {
				type: 'pinch',
				camera: { x: s.start.anchor.x - m.x / zoom, y: s.start.anchor.y - m.y / zoom, zoom },
			}
		}
		return { type: 'none' }
	}

	up(id: number, _x: number, _y: number): TouchAction {
		return this.lift(id, true)
	}

	cancel(id: number): TouchAction {
		return this.lift(id, false)
	}

	private lift(id: number, released: boolean): TouchAction {
		const s = this.state
		const forwarded = this.forwardedId === id
		if (forwarded) this.forwardedId = null
		if (s.kind === 'forwarded' && s.finger.id === id) {
			this.state = { kind: 'idle' }
		} else if (s.kind === 'panning' && s.finger.id === id) {
			this.state = { kind: 'idle' }
			const tap = released && !s.moved && this.context.deviceClass() !== 'phone'
			return tap ? { type: 'click' } : { type: 'none' }
		} else if (s.kind === 'pinching' && s.fingers.some((f) => f.id === id)) {
			this.state = { kind: 'ended', fingers: s.fingers.map((f) => f.id).filter((f) => f !== id) }
		} else if (s.kind === 'ended' && s.fingers.includes(id)) {
			const fingers = s.fingers.filter((f) => f !== id)
			this.state = fingers.length ? { kind: 'ended', fingers } : { kind: 'idle' }
		}
		return forwarded ? { type: 'forward' } : { type: 'none' }
	}
}
