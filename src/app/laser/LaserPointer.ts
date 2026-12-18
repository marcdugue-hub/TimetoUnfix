import {
	AURA_OPACITY,
	AURA_RADIUS,
	canvasSize,
	DOT_OPACITY,
	DOT_RADIUS,
	prune,
	RED,
	RING_MS,
	RING_OPACITY_MAX,
	ringOpacity,
	ringProgress,
	ringRadius,
	ringStroke,
	TRAIL_MS,
	TRAIL_OPACITY,
	trailAlpha,
	trailWidth,
} from './model'

/**
 * What the last drawn frame used, taken from the constants it draws with (design D5): never a
 * pixel. Absent before the first frame.
 */
export interface LaserDrawn {
	/** The opacity of the dot, 0 when no dot is drawn. */
	dotOpacity: number
	/** The opacity at which the aura starts, 0 when no dot is drawn. */
	auraOpacity: number
	/** The opacity the trail is composited at, 0 when it has no point. */
	trailOpacity: number
	/** How many times the trail was composited in the frame: 1 with a trail, 0 without. */
	trailGroups: number
	/** The opacity of a ring at its start, 0 with no ring. */
	ringOpacity: number
}

/** What the test hook reads of the mode: its state, the live trail points and the live rings. */
export interface LaserReadout extends Partial<LaserDrawn> {
	on: boolean
	trailPoints: number
	rings: number
}

/**
 * The temporary Hand of the board (change `mouse-wheel-zoom`, design D4), which the laser leaves
 * its presses and Space to: a pan draws no ring and leaves the mode on.
 */
export interface LaserHand {
	/** The Hand is armed (Space held) or pans. */
	active(): boolean
	/** Space with the focus on `target` would turn the Hand on. */
	takesSpace(target: EventTarget | null): boolean
}

export interface LaserPointerOptions {
	/** The board area the overlay covers, in CSS pixels. */
	area: HTMLElement
	/** The overlay canvas, already in the page and stretched over the area. */
	canvas: HTMLCanvasElement
	/** A press outside the board that is not the laser tile's leaves the mode. */
	onLeave: () => void
	/** The clock, `performance.now` by default. */
	now?: () => number
	/**
	 * False for the drawing alone, with no listener (change `presentation-mode`, design D9): the
	 * presentation feeds the pointer with `pointAt` and `pressAt`. True by default.
	 */
	inputs?: boolean
	/** The temporary Hand of the board, which takes Space and its presses before the laser. */
	hand?: LaserHand
}

/** A point of the trail or a ring of a press, with the time it was recorded. */
interface Point {
	x: number
	y: number
	t: number
}

/** A full circle, in radians. */
const TAU = Math.PI * 2

/**
 * The drawing and the input of the laser pointer mode (change `new-document-laser`, design D6 and
 * D7). It lives in the page only: it draws on a canvas over the board area and listens on `window`
 * in the capture phase, so that it sees a press before the board and the controls do. Nothing here
 * reaches the core, the document, the file or the history.
 *
 * Input while the mode is on: a press on the board is consumed and makes a ring; a movement on the
 * board is recorded and moves the dot; a press anywhere else — the laser tile excepted, whose own
 * click toggles the mode — leaves the mode and is left to its control. Escape leaves. Every other
 * key except Tab, and the clipboard events, are consumed. The wheel is not touched, so the camera
 * keeps working.
 */
export class LaserPointer {
	private readonly ctx: CanvasRenderingContext2D | null
	/** Where the trail is built, then composited once on the overlay (design D4). */
	private readonly scratch: HTMLCanvasElement
	private readonly scratchCtx: CanvasRenderingContext2D | null
	private readonly points: Point[] = []
	private readonly rings: Point[] = []
	private readonly now: () => number
	private readonly observer: ResizeObserver
	private dot: Point | null = null
	private drawn: LaserDrawn | null = null
	private frame = 0
	private stopped = false

	constructor(private readonly o: LaserPointerOptions) {
		this.ctx = o.canvas.getContext('2d')
		this.scratch = document.createElement('canvas')
		this.scratchCtx = this.scratch.getContext('2d')
		this.now = o.now ?? (() => performance.now())
		this.resize()
		this.observer = new ResizeObserver(() => this.resize())
		this.observer.observe(o.area)
		this.frame = requestAnimationFrame(this.tick)
		if (o.inputs === false) return
		window.addEventListener('pointerdown', this.down, true)
		window.addEventListener('pointermove', this.move, true)
		window.addEventListener('pointerup', this.up, true)
		window.addEventListener('click', this.click, true)
		window.addEventListener('dblclick', this.click, true)
		window.addEventListener('contextmenu', this.click, true)
		window.addEventListener('keydown', this.key, true)
		window.addEventListener('copy', this.clipboard, true)
		window.addEventListener('cut', this.clipboard, true)
		window.addEventListener('paste', this.clipboard, true)
	}

	/** The pointer is at a point of the overlay: the dot follows it and the trail grows. */
	pointAt(point: { x: number; y: number }): void {
		if (this.stopped) return
		const at = { ...point, t: this.now() }
		this.dot = at
		this.points.push(at)
	}

	/** A primary press at a point of the overlay makes a ring there. */
	pressAt(point: { x: number; y: number }): void {
		if (!this.stopped) this.rings.push({ ...point, t: this.now() })
	}

	/** Takes the dot, the trail and the rings away at once. */
	clear(): void {
		this.points.length = 0
		this.rings.length = 0
		this.dot = null
	}

	/** The live counts, pruned by the clock so that a read is never a stale number. */
	read(): Omit<LaserReadout, 'on'> {
		const now = this.now()
		return {
			trailPoints: prune(this.points, now, TRAIL_MS).length,
			rings: prune(this.rings, now, RING_MS).length,
			...this.drawn,
		}
	}

	/** Stops the drawing and the input, and clears everything the mode recorded. */
	stop(): void {
		if (this.stopped) return
		this.stopped = true
		cancelAnimationFrame(this.frame)
		this.observer.disconnect()
		window.removeEventListener('pointerdown', this.down, true)
		window.removeEventListener('pointermove', this.move, true)
		window.removeEventListener('pointerup', this.up, true)
		window.removeEventListener('click', this.click, true)
		window.removeEventListener('dblclick', this.click, true)
		window.removeEventListener('contextmenu', this.click, true)
		window.removeEventListener('keydown', this.key, true)
		window.removeEventListener('copy', this.clipboard, true)
		window.removeEventListener('cut', this.clipboard, true)
		window.removeEventListener('paste', this.clipboard, true)
		this.points.length = 0
		this.rings.length = 0
		this.dot = null
		this.drawn = null
		const ctx = this.ctx
		if (!ctx) return
		const { canvas } = this.o
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.clearRect(0, 0, canvas.width, canvas.height)
		this.scratchCtx?.clearRect(0, 0, this.scratch.width, this.scratch.height)
	}

	// ---------------------------------------------------------------- drawing

	/** The backing store follows the board area and the device pixel ratio of the screen. */
	private resize(): void {
		const { area, canvas } = this.o
		const rect = area.getBoundingClientRect()
		const dpr = window.devicePixelRatio || 1
		const size = canvasSize(rect, dpr)
		canvas.width = size.width
		canvas.height = size.height
		const ctx = this.ctx
		if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
		this.scratch.width = size.width
		this.scratch.height = size.height
		this.scratchCtx?.setTransform(dpr, 0, 0, dpr, 0, 0)
	}

	private readonly tick = (): void => {
		if (this.stopped) return
		this.draw(this.now())
		this.frame = requestAnimationFrame(this.tick)
	}

	private draw(now: number): void {
		const ctx = this.ctx
		if (!ctx) return
		const dpr = window.devicePixelRatio || 1
		const { canvas } = this.o
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
		ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr)
		this.pruneAll(now)
		const trail = this.drawTrail(ctx, now)
		this.drawDot(ctx)
		this.drawRings(ctx, now)
		ctx.globalAlpha = 1
		this.drawn = {
			dotOpacity: this.dot ? DOT_OPACITY : 0,
			auraOpacity: this.dot ? AURA_OPACITY : 0,
			trailOpacity: trail ? TRAIL_OPACITY : 0,
			trailGroups: trail ? 1 : 0,
			ringOpacity: this.rings.length > 0 ? RING_OPACITY_MAX : 0,
		}
	}

	/** Drops the points and the rings of the lists that outlived their life. */
	private pruneAll(now: number): void {
		keep(this.points, prune(this.points, now, TRAIL_MS))
		keep(this.rings, prune(this.rings, now, RING_MS))
	}

	/**
	 * Builds the trail on the scratch canvas, then composites it once on the overlay (design D4).
	 * From the oldest piece to the newest, a piece first erases what lies under its footprint, then
	 * paints itself, so a pixel never holds more than the alpha of the newest piece that covers it:
	 * no accumulation at the round joints, none at a crossing. Returns false when it has no piece.
	 */
	private drawTrail(ctx: CanvasRenderingContext2D, now: number): boolean {
		const points = this.points
		const scratch = this.scratchCtx
		if (!scratch || points.length < 2) return false
		const dpr = window.devicePixelRatio || 1
		scratch.setTransform(1, 0, 0, 1, 0, 0)
		scratch.clearRect(0, 0, this.scratch.width, this.scratch.height)
		scratch.setTransform(dpr, 0, 0, dpr, 0, 0)
		scratch.strokeStyle = RED
		scratch.lineCap = 'round'
		scratch.lineJoin = 'round'
		for (let i = 1; i < points.length; i++) {
			const from = points[i - 1]
			const to = points[i]
			if (!from || !to) continue
			const age = now - to.t
			scratch.lineWidth = trailWidth(age)
			scratch.beginPath()
			scratch.moveTo(from.x, from.y)
			scratch.lineTo(to.x, to.y)
			scratch.globalCompositeOperation = 'destination-out'
			scratch.globalAlpha = 1
			scratch.stroke()
			scratch.globalCompositeOperation = 'source-over'
			scratch.globalAlpha = trailAlpha(age)
			scratch.stroke()
		}
		scratch.globalCompositeOperation = 'source-over'
		scratch.globalAlpha = 1
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.globalAlpha = TRAIL_OPACITY
		ctx.drawImage(this.scratch, 0, 0)
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
		ctx.globalAlpha = 1
		return true
	}

	private drawDot(ctx: CanvasRenderingContext2D): void {
		const dot = this.dot
		if (!dot) return
		const aura = ctx.createRadialGradient(dot.x, dot.y, 0, dot.x, dot.y, AURA_RADIUS)
		aura.addColorStop(0, RED)
		aura.addColorStop(1, 'rgba(225, 29, 29, 0)')
		ctx.globalAlpha = AURA_OPACITY
		ctx.fillStyle = aura
		ctx.beginPath()
		ctx.arc(dot.x, dot.y, AURA_RADIUS, 0, TAU)
		ctx.fill()
		ctx.globalAlpha = DOT_OPACITY
		ctx.fillStyle = RED
		ctx.beginPath()
		ctx.arc(dot.x, dot.y, DOT_RADIUS, 0, TAU)
		ctx.fill()
	}

	private drawRings(ctx: CanvasRenderingContext2D, now: number): void {
		ctx.strokeStyle = RED
		for (const ring of this.rings) {
			const progress = ringProgress(now - ring.t)
			ctx.globalAlpha = ringOpacity(progress)
			ctx.lineWidth = ringStroke(progress)
			ctx.beginPath()
			ctx.arc(ring.x, ring.y, ringRadius(progress), 0, TAU)
			ctx.stroke()
		}
	}

	// ---------------------------------------------------------------- input

	/** True when the event happened on the board itself (or inside one of its shapes). */
	private onBoard(target: EventTarget | null): boolean {
		return target instanceof Element && target.closest('[data-board]') !== null
	}

	/** True on the laser tile, whose own click is the one thing a press there does. */
	private onLaserTile(target: EventTarget | null): boolean {
		return target instanceof Element && target.closest('[data-laser-tile]') !== null
	}

	/** The position of a pointer event in the coordinates of the overlay. */
	private point(e: { clientX: number; clientY: number }): { x: number; y: number } {
		const rect = this.o.area.getBoundingClientRect()
		return { x: e.clientX - rect.left, y: e.clientY - rect.top }
	}

	/** True when the Hand of the board takes this press: Space holds it, or the middle button. */
	private handTakes(e: PointerEvent): boolean {
		return e.button === 1 || this.o.hand?.active() === true
	}

	private readonly down = (e: PointerEvent): void => {
		if (this.onBoard(e.target) && this.handTakes(e)) return
		if (this.onBoard(e.target)) {
			e.preventDefault()
			e.stopPropagation()
			if (e.button === 0) this.rings.push({ ...this.point(e), t: this.now() })
			return
		}
		if (e.button !== 0) return
		// The laser tile toggles its own state on click: leaving here would toggle twice.
		if (this.onLaserTile(e.target)) return
		// Any other press leaves the mode and reaches its control untouched.
		this.o.onLeave()
	}

	private readonly move = (e: PointerEvent): void => {
		// Over a control the dot goes away and neither the trail nor a ring grows there.
		if (!this.onBoard(e.target) || this.o.hand?.active()) {
			this.dot = null
			return
		}
		const point = { ...this.point(e), t: this.now() }
		this.dot = point
		this.points.push(point)
		e.stopPropagation()
	}

	private readonly up = (e: PointerEvent): void => {
		if (!this.onBoard(e.target) || this.o.hand?.active()) return
		e.preventDefault()
		e.stopPropagation()
	}

	/** A press or a double press on the board opens nothing, and the board draws nothing. */
	private readonly click = (e: MouseEvent): void => {
		if (!this.onBoard(e.target)) return
		e.preventDefault()
		e.stopPropagation()
	}

	private readonly key = (e: KeyboardEvent): void => {
		if (e.key === 'Escape') {
			e.preventDefault()
			e.stopPropagation()
			this.o.onLeave()
			return
		}
		// Tab is a focus move, not an editing key: the controls stay reachable with the keyboard.
		if (e.key === 'Tab') return
		// Space on the board is the temporary Hand's (change `mouse-wheel-zoom`).
		if (e.key === ' ' && this.o.hand?.takesSpace(e.target)) return
		// The activation of the laser toggle is left to it, as a press on it is: Enter or Space
		// there is the only thing a key does, so the mode can be left from the keyboard too. Any
		// other key on it is an editing key of the board and is consumed like the rest.
		if (this.onLaserTile(e.target) && (e.key === 'Enter' || e.key === ' ')) return
		e.preventDefault()
		e.stopPropagation()
	}

	private readonly clipboard = (e: ClipboardEvent): void => {
		e.preventDefault()
		e.stopPropagation()
	}
}

/** Makes `target` hold the items of `items`, in place, so that a live list keeps its identity. */
function keep<T>(target: T[], items: T[]): void {
	target.length = 0
	target.push(...items)
}
