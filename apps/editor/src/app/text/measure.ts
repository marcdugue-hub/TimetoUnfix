import type { ContentMeasure } from './fit'

/** A rectangle of the coordinates of the client: the box of a line, or the block of an element. */
export interface LineRect {
	left: number
	top: number
	right: number
	bottom: number
}

/**
 * The rectangle a laid-out text takes inside its content box (`text-box-autofit`, design D3): the
 * union of its lines — the widest line, not the box around it — and the height of its block. The
 * lines are the rects of the text nodes only: the rect of a paragraph is as wide as the box.
 */
export function usedOf(
	lines: readonly LineRect[],
	block: LineRect,
): { width: number; height: number; left: number } {
	let left = Number.POSITIVE_INFINITY
	let right = Number.NEGATIVE_INFINITY
	for (const line of lines) {
		left = Math.min(left, line.left)
		right = Math.max(right, line.right)
	}
	return {
		// A centred line does not start at the content left: the width is the one of the letters.
		width: Number.isFinite(left) ? Math.max(0, right - left) : 0,
		// The block height is the height the fit reads at the same width, so the tight box finds the
		// same font size again. It is the height of the line boxes, not from the first line's rect:
		// the rect of a font whose ascent and descent are smaller than the line height (DejaVu Sans)
		// starts a half-leading below the top of its line box.
		height: Number.isFinite(left) ? block.bottom - block.top : 0,
		// Where the widest line starts in the content box: the label of a connector is drawn so
		// that its letters land on the field the measure gives (connector-label, design D7).
		left: Number.isFinite(left) ? left - block.left : 0,
	}
}

/**
 * Measures text with the layout engine of the page: a hidden element with the class of the
 * drawn text, filled with the HTML of the shape. It is the one place that touches the DOM for the
 * fit (rich-post-it, design D5). One element is reused for every measure.
 */
export class DomMeasure implements ContentMeasure {
	private readonly element: HTMLDivElement
	/** The same text with no width given and no break inside a word: its width is the widest word. */
	private readonly words: HTMLDivElement
	/** The same text on one line, as wide as its letters: its natural size. */
	private readonly line: HTMLDivElement
	private html = ''
	/** The font stack last set; the three elements keep the one of `.rich-text` until one is set. */
	private stack = ''
	/** The widest word at each font size for the text now measured and the font now set. */
	private readonly wordWidths = new Map<number, number>()

	constructor(parent: HTMLElement = document.body) {
		this.element = document.createElement('div')
		this.element.className = 'rich-text'
		this.element.setAttribute('aria-hidden', 'true')
		this.element.style.cssText =
			'position:fixed;left:-100000px;top:0;visibility:hidden;pointer-events:none;box-sizing:content-box;padding:0;margin:0'
		parent.append(this.element)
		this.words = document.createElement('div')
		this.words.className = 'rich-text'
		this.words.setAttribute('aria-hidden', 'true')
		this.words.style.cssText =
			'position:fixed;left:-100000px;top:0;visibility:hidden;pointer-events:none;box-sizing:content-box;padding:0;margin:0;width:min-content;overflow-wrap:normal'
		parent.append(this.words)
		this.line = document.createElement('div')
		this.line.className = 'rich-text'
		this.line.setAttribute('aria-hidden', 'true')
		this.line.style.cssText =
			'position:fixed;left:-100000px;top:0;visibility:hidden;pointer-events:none;box-sizing:content-box;padding:0;margin:0;width:max-content;white-space:nowrap'
		parent.append(this.line)
	}

	/** The font stack the three elements are measured with; the widest-word cache follows it. */
	setFont(stack: string): void {
		if (this.stack === stack) return
		this.stack = stack
		for (const element of [this.element, this.words, this.line]) {
			element.style.fontFamily = stack
		}
		// A word is not as wide in two fonts.
		this.wordWidths.clear()
	}

	/** Sets the text to measure, as the HTML of `richTextToHtml`. */
	setHtml(html: string): void {
		if (html === this.html) return
		this.html = html
		this.element.innerHTML = html
		this.words.innerHTML = html
		this.line.innerHTML = html
		this.wordWidths.clear()
	}

	height(fontSize: number, width: number): number {
		this.element.style.fontSize = `${fontSize}px`
		this.element.style.width = `${width}px`
		return this.element.getBoundingClientRect().height
	}

	/** The size of the text on one line at `fontSize`: the space its letters take. */
	natural(fontSize: number): { width: number; height: number } {
		this.line.style.fontSize = `${fontSize}px`
		const { width, height } = this.line.getBoundingClientRect()
		return { width, height }
	}

	wordWidth(fontSize: number): number {
		const known = this.wordWidths.get(fontSize)
		if (known !== undefined) return known
		this.words.style.fontSize = `${fontSize}px`
		const width = this.words.getBoundingClientRect().width
		this.wordWidths.set(fontSize, width)
		return width
	}

	/**
	 * The rectangle the text takes when laid out at `fontSize` in a content `width`, as the scene
	 * draws it: the widest line and the height of the block (`text-box-autofit`, design D3). The
	 * width of the element is its content width: its padding is zero.
	 */
	used(fontSize: number, width: number): { width: number; height: number; left?: number } {
		this.element.style.fontSize = `${fontSize}px`
		this.element.style.width = `${width}px`
		const lines: LineRect[] = []
		// The rect of a paragraph is as wide as the box: only the text nodes give its lines.
		const walker = document.createTreeWalker(this.element, NodeFilter.SHOW_TEXT)
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			if (!(node.textContent ?? '').trim()) continue
			const range = document.createRange()
			range.selectNodeContents(node)
			for (const r of range.getClientRects()) {
				lines.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom })
			}
		}
		return usedOf(lines, this.element.getBoundingClientRect())
	}
}
