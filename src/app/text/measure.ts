import type { ContentMeasure } from './fit'

/**
 * Measures text with the layout engine of the page: a hidden element with the class of the
 * drawn text, filled with the HTML of the shape. It is the one place that touches the DOM for the
 * fit (rich-post-it, design D5). One element is reused for every measure.
 */
export class DomMeasure implements ContentMeasure {
	private readonly element: HTMLDivElement
	private html = ''

	constructor(parent: HTMLElement = document.body) {
		this.element = document.createElement('div')
		this.element.className = 'rich-text'
		this.element.setAttribute('aria-hidden', 'true')
		this.element.style.cssText =
			'position:fixed;left:-100000px;top:0;visibility:hidden;pointer-events:none;box-sizing:content-box;padding:0;margin:0'
		parent.append(this.element)
	}

	/** Sets the text to measure, as the HTML of `richTextToHtml`. */
	setHtml(html: string): void {
		if (html === this.html) return
		this.html = html
		this.element.innerHTML = html
	}

	height(fontSize: number, width: number): number {
		this.element.style.fontSize = `${fontSize}px`
		this.element.style.width = `${width}px`
		return this.element.getBoundingClientRect().height
	}
}
