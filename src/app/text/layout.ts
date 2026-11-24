import type { RichText, VerticalAlign } from '../../core-pkg/board'
import { labelWidth } from '../board/connector'
import { type StoredBox, textArea } from './area'
import type { ContentMeasure } from './fit'
import { FitCache, fitFontSize, neededHeight, type TextSpec } from './fit'
import { SYSTEM_STACK } from './fonts'
import { richTextToHtml } from './html'
import { DomMeasure } from './measure'
import { verticalOffset } from './valign'

/**
 * What the layout asks of the measuring element: the DOM one, or a fake in a test (the browser
 * owns the layout, the page only asks).
 */
export interface Measure extends ContentMeasure {
	setFont(stack: string): void
	setHtml(html: string): void
	natural(fontSize: number): { width: number; height: number }
	/** The rectangle the text takes laid out at a size in a content width (`usedOf`). */
	used(fontSize: number, width: number): { width: number; height: number; left?: number }
}

/**
 * What the core gives the page to deal with text: the structure of a string, and the canonical
 * string of a structure. The gateway, the only module that imports values from the core package,
 * hands this object over (rich-post-it, design D6).
 */
export interface TextCodec {
	read(text: string): RichText
	write(text: RichText): string
	/** The address a link gets from what the user typed, or nothing when its scheme is not accepted. */
	linkAddress(input: string): string | undefined
	/** The structure of a pasted plain text: Markdown when it holds a construct, as typed otherwise. */
	pastedPlain(text: string): RichText
	/** True when a clipboard text claims to be a copy of shapes of this application. */
	isMarkedCopy(text: string): boolean
}

/**
 * The layout of text for the whole page: one measuring element, one cache of fits, one cache of
 * HTML. The scene draws with it, the text editor fits with it, and the heights the core is told
 * come from it, so that all agree (rich-post-it, design D5).
 */
export class TextLayout {
	private readonly fits = new FitCache()
	private readonly htmls = new Map<string, string>()
	/** The last fitted size of each text: where the search for the next size starts. */
	private readonly lastSizes = new Map<string, number>()

	constructor(
		private readonly codec: Pick<TextCodec, 'read'>,
		private readonly measure: Measure = new DomMeasure(),
	) {}

	/** The HTML of a text string, from the structure the core gives. */
	htmlOf(text: string): string {
		let html = this.htmls.get(text)
		if (html === undefined) {
			html = richTextToHtml(this.codec.read(text))
			if (this.htmls.size > 200) this.htmls.clear()
			this.htmls.set(text, html)
		}
		return html
	}

	/** Forget every fit and every hint: they all depend on the font that changed. */
	clear(): void {
		this.fits.clear()
		this.lastSizes.clear()
	}

	/**
	 * The font size of a text in a box, in the font it names (the system stack when it names none).
	 * A text with no characters uses the largest size, whatever the box; otherwise it is the largest
	 * whole size at which the text fits, and it is cached per font.
	 */
	fit(spec: TextSpec, text: string, w: number, h: number, font = SYSTEM_STACK): number {
		if (text === '' || spec.minFont === spec.maxFont) return spec.maxFont
		// The kinds do not fit alike (the range of the font and the padding): the key has the spec.
		const key = FitCache.key(`${spec.minFont}/${spec.maxFont}/${spec.padding}|${text}`, w, h, font)
		return this.fits.get(key, () => this.fitNow(spec, text, w, h, font))
	}

	/** The same, laid out afresh (for the test hook). */
	fitNow(spec: TextSpec, text: string, w: number, h: number, font = SYSTEM_STACK): number {
		if (text === '') return spec.maxFont
		this.measure.setFont(font)
		this.measure.setHtml(this.htmlOf(text))
		const hint = `${font}|${text}`
		const size = fitFontSize(this.measure, spec, w, h, this.lastSizes.get(hint))
		if (this.lastSizes.size > 200) this.lastSizes.clear()
		this.lastSizes.set(hint, size)
		return size
	}

	/**
	 * The space a text takes drawn on one line in a field `w` wide, as the scene draws it: the width
	 * of its letters, cut at the width of the field, and the height of the line. The core hit-tests
	 * a drawn text with it (avatar-smileys, design D10).
	 */
	extent(
		spec: TextSpec,
		text: string,
		w: number,
		h: number,
		font = SYSTEM_STACK,
	): { width: number; height: number } {
		const size = this.fit(spec, text, w, h, font)
		this.measure.setFont(font)
		this.measure.setHtml(this.htmlOf(text))
		const natural = this.measure.natural(size)
		return { width: Math.min(natural.width, w), height: natural.height }
	}

	/** The height of a box of width `w` that holds the text at the smallest font size. */
	needed(spec: TextSpec, text: string, w: number, font = SYSTEM_STACK): number {
		// An empty text at a fixed font is one line high, not the zero a measure of nothing gives:
		// the auto free text keeps its one-line box when its last character is erased.
		if (text === '' && spec.minFont === spec.maxFont) return spec.lineHeight * spec.maxFont
		this.measure.setFont(font)
		this.measure.setHtml(text === '' ? '' : this.htmlOf(text))
		return neededHeight(this.measure, spec, w)
	}

	/**
	 * The rectangle the text takes when laid out in `w` by `h` — the default area of a label —
	 * as the scene draws it: the text is fitted there, then measured at that size in the content
	 * width (`text-box-autofit`, design D3). It is what the box of an auto label hugs.
	 */
	used(
		spec: TextSpec,
		text: string,
		w: number,
		h: number,
		font = SYSTEM_STACK,
	): { width: number; height: number } {
		const size = this.fit(spec, text, w, h, font)
		this.measure.setFont(font)
		this.measure.setHtml(this.htmlOf(text))
		return this.measure.used(size, w - 2 * spec.padding)
	}

	/**
	 * The height the block of lines of a label takes in the area `w` by `h`, as the scene draws
	 * it: the lines at the fitted font size in the content width, with the padding of the kind
	 * on each side. The vertical alignment places this block in the area (`text-box`, design D3).
	 */
	block(spec: TextSpec, text: string, w: number, h: number, font = SYSTEM_STACK): number {
		const size = this.fit(spec, text, w, h, font)
		this.measure.setFont(font)
		this.measure.setHtml(this.htmlOf(text))
		return this.measure.height(size, w - 2 * spec.padding) + 2 * spec.padding
	}

	/**
	 * The space between the top of the area and the top of the padding of a label, so that its
	 * block sits at the top, the middle or the bottom of the area: `spec.padding` for the top
	 * choice or no choice, more for the others (spec `text-box`, design D3). An empty text has
	 * no block, and nothing to place.
	 */
	paddingTop(
		spec: TextSpec,
		text: string,
		area: { w: number; h: number },
		font: string,
		align: VerticalAlign | undefined,
	): number {
		if (align === undefined || align === 'top' || text === '') return spec.padding
		const block = this.block(spec, text, area.w, area.h, font)
		// At an imposed size the text is never cut: a block taller than its frame overflows on
		// both sides (middle) or above it (bottom) (change `text-size`, design D5).
		if ('imposed' in spec && spec.imposed === true) {
			const free = area.h - block
			return spec.padding + (align === 'middle' ? free / 2 : free)
		}
		return spec.padding + verticalOffset(align, area.h, block)
	}

	/**
	 * The field of the label of a connector (connector-label, design D7): the text laid out at the
	 * fixed size of its kind in the maximum width of its placement, as wide as its widest line and
	 * never wider than that width, as high as its lines. The scene draws it, the core hits it and
	 * the editor grows to it, so that the three agree.
	 */
	label(
		spec: TextSpec,
		text: string,
		font = SYSTEM_STACK,
	): { width: number; height: number; left: number; max: number } {
		const max = spec.placement.type === 'onLine' ? spec.placement.maxWidth : 200
		this.measure.setFont(font)
		this.measure.setHtml(this.htmlOf(text))
		const used = this.measure.used(spec.maxFont, max)
		const width = labelWidth([used.width], max)
		// `left` is where the widest line starts when the text is laid out in the maximum width:
		// the scene lays it out there too and shifts it by that much, so that the letters fill the
		// field exactly whatever the alignment of the paragraphs.
		return { width, height: used.height, left: used.left ?? (max - width) / 2, max }
	}

	/**
	 * The rectangle the core is told about the text of a shape (`text-box-autofit`, design D3):
	 * the used rectangle of a label that carries no text box, the natural extent of a name (the
	 * hit area of the name of an avatar), and nothing for a shape whose box the user stored or a
	 * kind whose text grows its shape.
	 */
	extentOf(
		spec: TextSpec,
		text: string,
		w: number,
		h: number,
		font = SYSTEM_STACK,
		box?: StoredBox,
	): { width: number; height: number } | undefined {
		if (spec.placement.type === 'below') {
			const area = textArea(spec, w, h, box)
			return this.extent(spec, text, area.w, area.h, font)
		}
		if (spec.placement.type === 'onLine') {
			const { width, height } = this.label(spec, text, font)
			return { width, height }
		}
		if (box) return undefined
		const area = textArea(spec, w, h)
		return this.used(spec, text, area.w, area.h, font)
	}
}
