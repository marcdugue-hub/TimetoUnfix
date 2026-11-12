import type { SlideInfo } from '../../core-pkg/board'
import type { HostAdapter } from '../../host'
import { presentationAction } from '../board/key-bindings'
import { type Box, fitSlide, type View } from './fit'
import { startSlide } from './start'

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
}

export type PresentFrom = 'first' | 'here'

/** What the test hook reads (design D18): states and numbers, never a pixel. */
export interface PresentationReadout {
	running: boolean
	index: number
	slideId: string | null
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
	/** Called whenever what the view shows changes. */
	onChange: () => void
}

export class PresentationMode {
	private running = false
	private slides: readonly SlideInfo[] = []
	private index = 0
	private view: View | null = null
	/** The cover of the outside of the frame (design D4), given by the view once it is mounted. */
	private cover: SVGPathElement | null = null

	constructor(private readonly o: PresentationOptions) {}

	/** The cover path of the view, or null when the view unmounts. */
	attachCover(cover: SVGPathElement | null): void {
		this.cover = cover
		this.paint()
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
		this.o.onStart()
		this.running = true
		this.slides = [...slides]
		window.addEventListener('resize', this.refit)
		this.listen()
		this.show(index)
		void this.o.host.setFullScreen(true)
		this.o.onChange()
	}

	/** Goes to the slide `index`, held within the sequence: the ends do not wrap. */
	private go(index: number): void {
		const target = Math.min(this.slides.length - 1, Math.max(0, index))
		if (target === this.index) return
		this.show(target)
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
	}

	private readonly consume = (e: Event): void => {
		e.preventDefault()
		e.stopPropagation()
	}

	private readonly keydown = (e: KeyboardEvent): void => {
		this.consume(e)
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
			default:
				return
		}
	}

	private readonly pointerdown = (e: PointerEvent): void => {
		this.consume(e)
		if (e.button === 0) this.pressed = true
	}

	/** A primary click on the screen goes to the next slide. */
	private readonly pointerup = (e: PointerEvent): void => {
		this.consume(e)
		if (e.button !== 0 || !this.pressed) return
		this.pressed = false
		this.go(this.index + 1)
	}

	/** Shows the slide `index`, with a cut: its page made current, its frame fitted to the screen. */
	private show(index: number): void {
		const slide = this.slides[index]
		if (!slide) return
		this.index = index
		if (slide.page !== this.o.board.currentPage()) this.o.board.switchPage(slide.page)
		this.view = fitSlide(slide, this.o.screen())
		this.paint()
	}

	/** The window changed size: the slide is fitted again at once (design D4). */
	private readonly refit = (): void => {
		const slide = this.slides[this.index]
		if (!this.running || !slide) return
		this.view = fitSlide(slide, this.o.screen())
		this.paint()
	}

	/**
	 * Draws the board under the view and the cover around the frame: the screen with a hole where
	 * the frame lies, filled with the board background (design D4).
	 */
	private paint(): void {
		const slide = this.slides[this.index]
		const view = this.view
		if (!this.running || !view || !slide) return
		this.o.board.setView(view)
		const { w, h } = this.o.screen()
		const left = (slide.x - view.x) * view.zoom
		const top = (slide.y - view.y) * view.zoom
		const fw = slide.w * view.zoom
		const fh = slide.h * view.zoom
		this.cover?.setAttribute('d', `M0 0H${w}V${h}H0Z M${left} ${top}h${fw}v${fh}h${-fw}Z`)
	}

	read(): PresentationReadout {
		const slide = this.running ? this.slides[this.index] : undefined
		return {
			running: this.running,
			index: this.index,
			slideId: slide?.id ?? null,
			total: this.running ? this.slides.length : 0,
			view: this.running ? this.view : null,
			transitioning: false,
			highlighter: false,
			strokes: 0,
			strokesOnPage: 0,
		}
	}
}
