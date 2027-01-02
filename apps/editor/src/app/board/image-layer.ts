import { bannerFontSize } from './banner'

const SVG_NS = 'http://www.w3.org/2000/svg'

/** The strip under a card: a neutral light grey, a thin line above it and a dark grey text. */
const STRIP_FILL = '#e6e6e6'
const STRIP_LINE = '#bfbfbf'
const STRIP_INK = '#404040'
const STRIP_FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif'

function node(
	tag: 'rect' | 'image' | 'line' | 'text',
	attrs: Record<string, string | number>,
): SVGElement {
	const element = document.createElementNS(SVG_NS, tag)
	for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, String(value))
	return element
}

/**
 * A band drawn under the picture of a shape that has one (the card of `unfix-cards`): its height
 * in document units, which the box holds under the picture, and its text.
 */
export interface ImageStrip {
	height: number
	text?: string
}

export interface ImageOptions {
	strip?: ImageStrip
}

/**
 * The picture of an `image` shape: one SVG `image` that fills the box, from a blob URL (image-
 * import, design D5). The picture is never inlined in the page: an SVG drawn this way is a picture
 * in which no script runs and no resource loads. `preserveAspectRatio="none"` because the box
 * already has the ratio of the picture. Without a URL (the session holds no bytes for the asset)
 * a dashed placeholder is drawn. `data-state` says whether the picture loaded, for a test to read.
 * This is the only function that draws an image: the board, the later cards and the export read
 * it (design D12).
 */
export function drawImage(
	box: { w: number; h: number },
	url: string | undefined,
	options: ImageOptions = {},
): SVGElement[] {
	// The strip takes the bottom of the box; the picture the rest, whole, at the ratio of the box.
	const strip = options.strip
	const stripHeight = strip ? Math.min(strip.height, box.h) : 0
	const picture = { w: box.w, h: box.h - stripHeight }
	const banner = strip ? bannerNodes(box.w, box.h, stripHeight, strip.text ?? '') : []
	if (url === undefined) {
		return [
			node('rect', {
				'data-part': 'picture-missing',
				width: picture.w,
				height: picture.h,
				fill: 'none',
				stroke: '#bfbfbf',
				'stroke-width': 1,
				'stroke-dasharray': '6 4',
			}),
			...banner,
		]
	}
	const image = node('image', {
		'data-part': 'picture',
		'data-state': 'loading',
		href: url,
		width: picture.w,
		height: picture.h,
		preserveAspectRatio: 'none',
	})
	image.addEventListener('load', () => image.setAttribute('data-state', 'loaded'))
	image.addEventListener('error', () => image.setAttribute('data-state', 'error'))
	return [image, ...banner]
}

/**
 * The banner of a card: a strip, a thin line on its top edge and one centered line of text fitted
 * to the strip (`banner.ts`). Drawn here, by the one function that draws an image, so the board
 * and the export show the same thing.
 */
function bannerNodes(width: number, boxHeight: number, height: number, text: string): SVGElement[] {
	const top = boxHeight - height
	const size = bannerFontSize(text, width, height)
	const label = node('text', {
		'data-part': 'card-banner-text',
		x: width / 2,
		y: top + height / 2,
		'text-anchor': 'middle',
		'dominant-baseline': 'central',
		'font-size': size,
		'font-family': STRIP_FONT,
		fill: STRIP_INK,
		'pointer-events': 'none',
	})
	label.textContent = text
	return [
		node('rect', {
			'data-part': 'card-banner',
			x: 0,
			y: top,
			width,
			height,
			fill: STRIP_FILL,
		}),
		node('line', {
			'data-part': 'card-banner-line',
			x1: 0,
			y1: top,
			x2: width,
			y2: top,
			stroke: STRIP_LINE,
			'stroke-width': 0.5,
		}),
		label,
	]
}
