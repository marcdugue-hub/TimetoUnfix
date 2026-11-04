const SVG_NS = 'http://www.w3.org/2000/svg'

function node(tag: 'rect' | 'image', attrs: Record<string, string | number>): SVGElement {
	const element = document.createElementNS(SVG_NS, tag)
	for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, String(value))
	return element
}

/**
 * A band drawn under the picture of an image: the hook of the cards of a later change (image-
 * import, design D12). Accepted and ignored here.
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
	// The strip is the hook of the cards: nothing is drawn for it yet.
	_options: ImageOptions = {},
): SVGElement[] {
	if (url === undefined) {
		return [
			node('rect', {
				'data-part': 'picture-missing',
				width: box.w,
				height: box.h,
				fill: 'none',
				stroke: '#bfbfbf',
				'stroke-width': 1,
				'stroke-dasharray': '6 4',
			}),
		]
	}
	const picture = node('image', {
		'data-part': 'picture',
		'data-state': 'loading',
		href: url,
		width: box.w,
		height: box.h,
		preserveAspectRatio: 'none',
	})
	picture.addEventListener('load', () => picture.setAttribute('data-state', 'loaded'))
	picture.addEventListener('error', () => picture.setAttribute('data-state', 'error'))
	return [picture]
}
