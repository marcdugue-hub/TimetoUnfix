import type { SlideInfo } from '../../core-pkg/board'
import type { HostAdapter } from '../../host'
import { presentationAction } from '../board/key-bindings'
import type { LaserPointer, LaserReadout } from '../laser/LaserPointer'
import { type Box, fitSlide, type View } from './fit'
import { HIGHLIGHTER_COLOR, HIGHLIGHTER_OPACITY, Highlighter, strokePath } from './highlighter'
import { startSlide } from './start'
import { type Glide, TRANSITION_MS, transitionBox, transitionView } from './transition'

/**
 * The running presentation (change `presentation-mode`, design D1): page state only. It reaches
 * the board through what `BoardPage` gives it from the gateway, writes nothing in the document and
 * adds nothing to the history.
 */

/** What the presentation reads of the board and the few things it asks of it. */
export interface PresentationBoard {
	/** The slides of the sequence, in order, as the core sent them last. */
	slides(): readonly SlideInfo[]
	currentPage(): string
	/** Makes a page current, as the page control does (session state, never a step). */
	switchPage(id: string): void
	/** The selected shapes. */
	selection(): readonly string[]
	/** The part of the board the editor camera shows, in document units. */
	visible(): Box
	/** Ends a shape open for editing, as a press on a control of the page does. */
	endEdit(): void
	/** Draws the board under the view of the presentation, or under the editor camera (null). */
	setView(view: View | null): void
	/** The transition of the document (spec `presentation`, a setting of the document). */
	transition(): 'animated' | 'cut'
}

export type PresentFrom = 'first' | 'here'

/** What the test hook reads (design D18): states and numbers, never a pixel. */
export interface PresentationReadout {
	running: boolean
	index: number
	slideId: string | null
	/** The name of the frame of the slide shown, empty when it has none. */
	slideName: string
	total: number
	view: View | null
	transitioning: boolean
	highlighter: boolean
	strokes: number
	strokesOnPage: number
}

export interface PresentationOptions {
	board: PresentationBoard
	host: Pick<HostAdapter, 'setFullScreen' | 'onFullScreenLeft'>
	/** The size of the screen the slide fills, in CSS pixels. */
	screen: () => { w: number; h: number }
	/** Called when the presentation starts, before anything is shown. */
	onStart: () => void
	/** Called when the presentation ends, before the focus is given back: the interface returns. */
	onEnd: () => void
	/** Called whenever what the view shows changes. */
	onChange: () => void
	/**
	 * Called with the frame of each slide the presenter shows, and `null` at the end (change
	 * `facilitation`, design D5): the presentation of an online board is followed by the others.
	 */
	onSlide?: (frame: string | null) => void
}

/** The slide a follower shows, as the server numbers it (change `facilitation`, design D1). */
export interface FollowedSlide {
	frame: string
	n: number
	total: number
}

export class PresentationMode {
	private running = false
	private slides: readonly SlideInfo[] = []
	private index = 0
	private view: View | null = null
	/** The frame box the hole of the cover follows, in document units (design D4 and D5). */
	private box: Box | null = null
	/** The running transition, or null (design D5). */
	private glide: Glide | null = null
	private frame = 0
	/** The page and the focus when the presentation started, given back at its end (design D10). */
	private snapshot: { page: string; focus: Element | null } = { page: '', focus: null }
	/** The window was full screen before the presentation: it stays so at the end. */
	private wasFullScreen = false
	private stopLeave: (() => void) | null = null
	/** The cover of the outside of the frame (design D4), given by the view once it is mounted. */
	private cover: SVGPathElement | null = null
	/** The highlighter (design D8): on or off, its strokes, and the group that draws them. */
	private highlighting = false
	private readonly highlighter = new Highlighter()
	private strokesCamera: SVGGElement | null = null
	private strokesGroup: SVGGElement | null = null
	/** The drawing of the laser pointer, fed by the presentation (design D9). */
	private laser: LaserPointer | null = null
	/** The slide followed, numbered by the server, while this page follows another's presentation
	 * (change `facilitation`, design D5); null when this page presents or none runs. */
	private followed: FollowedSlide | null = null

	constructor(private readonly o: PresentationOptions) {}

	/** The cover path of the view, or null when the view unmounts. */
	attachCover(cover: SVGPathElement | null): void {
		this.cover = cover
		this.paint()
	}

	/**
	 * The group that follows the view and the group of the strokes inside it, or null when the view
	 * unmounts. The strokes are one group at 45 % opacity, so that overlaps do not darken.
	 */
	attachStrokes(camera: SVGGElement | null, strokes: SVGGElement | null): void {
		this.strokesCamera = camera
		this.strokesGroup = strokes
		strokes?.setAttribute('opacity', String(HIGHLIGHTER_OPACITY))
		this.drawStrokes()
		this.paint()
	}

	/** The drawing of the laser of the view, or null when the view unmounts. */
	attachLaser(laser: LaserPointer | null): void {
		this.laser = laser
	}

	/** What the laser of the presentation draws, for the test hook; null when none runs. */
	laserRead(): Omit<LaserReadout, 'on'> | null {
		return this.running && this.laser ? this.laser.read() : null
	}

	/** True while the highlighter is on. */
	isHighlighting(): boolean {
		return this.running && this.highlighting
	}

	/** True while the presentation runs. */
	isRunning(): boolean {
		return this.running
	}

	/**
	 * Starts the presentation at the first slide, or from here (design D3 and D10). Nothing happens
	 * when it already runs or when the sequence is empty.
	 */
	start(from: PresentFrom): void {
		if (this.running) return
		const { board } = this.o
		const slides = board.slides()
		const index = startSlide(slides, from, board.currentPage(), board.selection(), board.visible())
		if (index === null) return
		board.endEdit()
		this.snapshot = { page: board.currentPage(), focus: document.activeElement }
		this.o.onStart()
		this.running = true
		this.slides = [...slides]
		this.wasFullScreen = false
		this.highlighting = false
		this.highlighter.erase()
		window.addEventListener('resize', this.refit)
		this.listen()
		this.show(index, false)
		this.o.onSlide?.(this.slides[this.index]?.id ?? null)
		// A window that leaves full screen, by the system or the browser, ends the presentation.
		this.stopLeave = this.o.host.onFullScreenLeft(() => this.end(true))
		void this.o.host.setFullScreen(true).then((was) => {
			this.wasFullScreen = was
		})
		this.o.onChange()
	}

	/**
	 * Follows the presentation of another participant (change `facilitation`, design D5): starts it
	 * on the slide `slide` when none runs, else goes to it with the document's transition. Its keys,
	 * its click and Escape do nothing, and leaving full screen keeps it in the window. A frame this
	 * page does not hold (yet) changes nothing.
	 */
	follow(slide: FollowedSlide): void {
		if (this.running && this.followed === null) return
		const { board } = this.o
		const slides = board.slides()
		const index = slides.findIndex((s) => s.id === slide.frame)
		if (index < 0) return
		this.followed = slide
		this.slides = [...slides]
		if (this.running) {
			this.show(index, true)
			this.o.onChange()
			return
		}
		board.endEdit()
		this.snapshot = { page: board.currentPage(), focus: document.activeElement }
		this.o.onStart()
		this.running = true
		this.wasFullScreen = false
		this.highlighting = false
		this.highlighter.erase()
		window.addEventListener('resize', this.refit)
		this.listen()
		this.show(index, false)
		void this.o.host.setFullScreen(true).then((was) => {
			this.wasFullScreen = was
		})
		this.o.onChange()
	}

	/**
	 * Ends a followed presentation (the presenter ended it, or left): the session is given back as
	 * at the end of one's own, the page shown before it included. Nothing when this page presents.
	 */
	stopFollowing(): void {
		if (this.isFollowing()) this.end()
	}

	/** True while this page follows the presentation of another participant. */
	isFollowing(): boolean {
		return this.running && this.followed !== null
	}

	/**
	 * Ends the presentation at once, even during a transition, and gives the session back (design
	 * D10): the page that was current (the core gives back its camera and its selection), the
	 * interface, the focus, and the window state. `left` says that the window already left full
	 * screen, so the host is not asked again.
	 */
	end(left = false): void {
		if (!this.running) return
		if (this.followed === null) this.o.onSlide?.(null)
		this.followed = null
		cancelAnimationFrame(this.frame)
		this.glide = null
		this.running = false
		this.unlisten()
		window.removeEventListener('resize', this.refit)
		this.stopLeave?.()
		this.stopLeave = null
		const { board } = this.o
		board.setView(null)
		if (board.currentPage() !== this.snapshot.page) board.switchPage(this.snapshot.page)
		this.view = null
		this.box = null
		// The strokes go with the presentation (design D8).
		this.highlighting = false
		this.highlighter.erase()
		this.drawStrokes()
		// The laser goes with the presentation at once (spec `laser-pointer`).
		this.laser?.stop()
		this.laser = null
		this.o.onEnd()
		const focus = this.snapshot.focus
		if (focus instanceof HTMLElement && focus.isConnected) focus.focus()
		else document.querySelector<SVGElement>('[data-board]')?.focus()
		this.snapshot = { page: '', focus: null }
		if (!left && !this.wasFullScreen) void this.o.host.setFullScreen(false)
		this.o.onChange()
	}

	/** Goes to the slide `index`, held within the sequence: the ends do not wrap. */
	private go(index: number): void {
		const target = Math.min(this.slides.length - 1, Math.max(0, index))
		if (target === this.index) return
		this.show(target, true)
		this.o.onSlide?.(this.slides[this.index]?.id ?? null)
		this.o.onChange()
	}

	// ---------------------------------------------------------------- input (design D6)

	/** True between a primary press and its release. */
	private pressed = false

	/**
	 * The presentation owns the input while it runs: it listens on the window in the capture phase
	 * and consumes every key and press, so that neither the board, nor the page, nor the browser
	 * sees them.
	 */
	private listen(): void {
		window.addEventListener('keydown', this.keydown, true)
		window.addEventListener('keyup', this.consume, true)
		window.addEventListener('pointerdown', this.pointerdown, true)
		window.addEventListener('pointerup', this.pointerup, true)
		window.addEventListener('pointermove', this.pointermove, true)
		// The wheel and a right press do nothing: neither the board nor the browser (its zoom, its
		// menu) acts on them.
		window.addEventListener('wheel', this.consume, { capture: true, passive: false })
		window.addEventListener('contextmenu', this.consume, true)
	}

	private unlisten(): void {
		window.removeEventListener('keydown', this.keydown, true)
		window.removeEventListener('keyup', this.consume, true)
		window.removeEventListener('pointerdown', this.pointerdown, true)
		window.removeEventListener('pointerup', this.pointerup, true)
		window.removeEventListener('pointermove', this.pointermove, true)
		window.removeEventListener('wheel', this.consume, true)
		window.removeEventListener('contextmenu', this.consume, true)
		this.pressed = false
	}

	private readonly consume = (e: Event): void => {
		e.preventDefault()
		e.stopPropagation()
	}

	private readonly keydown = (e: KeyboardEvent): void => {
		this.consume(e)
		// A follower's keys do nothing: the presenter moves the slides (change `facilitation`).
		if (this.followed !== null) return
		const action = presentationAction({
			key: e.key,
			code: e.code,
			accel: e.metaKey,
			shift: e.shiftKey,
			alt: e.altKey,
			ctrl: e.ctrlKey,
		})
		switch (action) {
			case 'next':
				this.go(this.index + 1)
				return
			case 'previous':
				this.go(this.index - 1)
				return
			case 'first':
				this.go(0)
				return
			case 'last':
				this.go(this.slides.length - 1)
				return
			case 'exit':
				this.end()
				return
			case 'highlighter':
				if (e.repeat) return
				this.highlighting = !this.highlighting
				this.highlighter.end()
				// The highlighter hides the laser: no dot, no trail, no ring.
				if (this.highlighting) this.laser?.clear()
				this.pressed = false
				this.o.onChange()
				return
			case 'erase':
				this.highlighter.erase()
				this.drawStrokes()
				this.o.onChange()
				return
			default:
				return
		}
	}

	private readonly pointerdown = (e: PointerEvent): void => {
		this.consume(e)
		if (this.followed !== null) return
		if (e.button !== 0) return
		this.pressed = true
		const view = this.viewNow()
		if (!this.highlighting) {
			this.laser?.pressAt(this.screenPoint(e))
			return
		}
		if (view) {
			this.highlighter.begin(this.o.board.currentPage(), this.screenPoint(e), view)
			this.drawStrokes()
		}
	}

	/** The laser follows the pointer; a drag with the highlighter on extends its stroke instead. */
	private readonly pointermove = (e: PointerEvent): void => {
		this.consume(e)
		if (!this.highlighting) {
			this.laser?.pointAt(this.screenPoint(e))
			return
		}
		const view = this.viewNow()
		if (!this.pressed || !view) return
		this.highlighter.extend(this.screenPoint(e), view)
		this.drawStrokes()
	}

	/**
	 * A primary click on the screen goes to the next slide; with the highlighter on, the release
	 * ends the stroke instead.
	 */
	private readonly pointerup = (e: PointerEvent): void => {
		this.consume(e)
		if (this.followed !== null) return
		if (e.button !== 0 || !this.pressed) return
		this.pressed = false
		if (this.highlighting) {
			this.highlighter.end()
			this.o.onChange()
			return
		}
		this.go(this.index + 1)
	}

	/** A pointer event in screen pixels of the board, which covers the window. */
	private screenPoint(e: { clientX: number; clientY: number }): { x: number; y: number } {
		return { x: e.clientX, y: e.clientY }
	}

	/** Draws the strokes of the current page, in document units, inside the group of the view. */
	private drawStrokes(): void {
		const group = this.strokesGroup
		if (!group) return
		const paths = this.running
			? this.highlighter.strokesOn(this.o.board.currentPage()).map((stroke) => {
					const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
					path.setAttribute('d', strokePath(stroke))
					path.setAttribute('stroke', HIGHLIGHTER_COLOR)
					path.setAttribute('stroke-width', String(stroke.width))
					path.setAttribute('stroke-linecap', 'round')
					path.setAttribute('stroke-linejoin', 'round')
					path.setAttribute('fill', 'none')
					return path
				})
			: []
		group.replaceChildren(...paths)
	}

	/**
	 * Shows the slide `index` (design D5): its page made current and its frame fitted to the screen.
	 * A transition that runs first jumps to its end. The move glides when it may (the transition of
	 * the document is animated, the slide is on the same page and the system does not ask for
	 * reduced motion), else it cuts.
	 */
	private show(index: number, move: boolean): void {
		const slide = this.slides[index]
		if (!slide) return
		this.finishGlide()
		this.index = index
		const samePage = slide.page === this.o.board.currentPage()
		if (!samePage) {
			this.o.board.switchPage(slide.page)
			this.drawStrokes()
		}
		const target = fitSlide(slide, this.o.screen())
		const from = this.view
		const fromBox = this.box
		if (move && samePage && from && fromBox && this.animated()) {
			this.glide = { from, to: target, fromBox, toBox: slide, start: performance.now() }
			this.frame = requestAnimationFrame(this.tick)
			return
		}
		this.view = target
		this.box = slide
		this.paint()
	}

	/** True when a move glides: the setting is animated and no reduced motion is asked for. */
	private animated(): boolean {
		if (this.o.board.transition() !== 'animated') return false
		return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
	}

	/** Ends a running transition at once, at the slide it was reaching. */
	private finishGlide(): void {
		const glide = this.glide
		if (!glide) return
		cancelAnimationFrame(this.frame)
		this.glide = null
		this.view = glide.to
		this.box = glide.toBox
		this.paint()
	}

	/** One frame of a transition: the view and the hole of the cover at the time elapsed. */
	private readonly tick = (): void => {
		const glide = this.glide
		if (!glide) return
		const elapsed = performance.now() - glide.start
		if (elapsed >= TRANSITION_MS) {
			this.finishGlide()
			return
		}
		this.view = transitionView(glide.from, glide.to, elapsed, this.o.screen())
		this.box = transitionBox(glide.fromBox, glide.toBox, elapsed)
		this.paint()
		this.frame = requestAnimationFrame(this.tick)
	}

	/** The window changed size: the slide is fitted again at once (design D4). */
	private readonly refit = (): void => {
		const slide = this.slides[this.index]
		if (!this.running || !slide) return
		this.finishGlide()
		this.view = fitSlide(slide, this.o.screen())
		this.box = slide
		this.paint()
	}

	/**
	 * Draws the board under the view and the cover around the frame: the screen with a hole where
	 * the frame lies, filled with the board background (design D4).
	 */
	private paint(): void {
		const slide = this.box
		const view = this.view
		if (!this.running || !view || !slide) return
		this.o.board.setView(view)
		this.strokesCamera?.setAttribute(
			'transform',
			`scale(${view.zoom}) translate(${-view.x} ${-view.y})`,
		)
		const { w, h } = this.o.screen()
		const left = (slide.x - view.x) * view.zoom
		const top = (slide.y - view.y) * view.zoom
		const fw = slide.w * view.zoom
		const fh = slide.h * view.zoom
		this.cover?.setAttribute('d', `M0 0H${w}V${h}H0Z M${left} ${top}h${fw}v${fh}h${-fw}Z`)
	}

	/** The view at this moment: during a transition, the one of the time elapsed (design D5). */
	private viewNow(): View | null {
		const glide = this.glide
		if (!glide) return this.view
		const elapsed = performance.now() - glide.start
		return elapsed >= TRANSITION_MS
			? glide.to
			: transitionView(glide.from, glide.to, elapsed, this.o.screen())
	}

	read(): PresentationReadout {
		const slide = this.running ? this.slides[this.index] : undefined
		const glide = this.glide
		const followed = this.running ? this.followed : null
		return {
			running: this.running,
			index: followed ? followed.n - 1 : this.index,
			slideId: slide?.id ?? null,
			slideName: slide?.name ?? '',
			total: followed ? followed.total : this.running ? this.slides.length : 0,
			view: this.running ? this.viewNow() : null,
			transitioning: glide !== null && performance.now() - glide.start < TRANSITION_MS,
			highlighter: this.isHighlighting(),
			strokes: this.highlighter.count(),
			strokesOnPage: this.running
				? this.highlighter.strokesOn(this.o.board.currentPage()).length
				: 0,
		}
	}
}
