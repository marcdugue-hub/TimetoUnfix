import type { ContentMeasure } from './fit'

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
}
