import { numberText, SVG_NS } from './svg'

/**
 * The text of a shape as SVG text, for the PNG (spec `export`, "A PNG is rasterized from the same
 * SVG"; design D4). The board draws a text in a `foreignObject`, and Chromium taints a canvas that
 * draws an SVG image holding one when the image comes from a blob (verified at apply, and the
 * desktop policy allows no `data:` image), so the PNG could not be read back. The PNG is therefore
 * rasterized from the same file in which each text `foreignObject` is replaced by SVG `<text>` runs:
 * one per line, each character at the x the browser laid it out. The layout is the browser's own,
 * read from a copy of the drawn text in an unturned, unzoomed element, so a turned or zoomed shape
 * reads the same. The SVG file itself keeps the `foreignObject` (design D3).
 */

interface Origin {
	left: number
	top: number
}

const measurer = (() => {
	let canvas: CanvasRenderingContext2D | null = null
	return () => {
		canvas ??= document.createElement('canvas').getContext('2d')
		return canvas
	}
})()

/** The distance from the top of the content area of a line to its baseline, for a font. */
function ascentOf(style: CSSStyleDeclaration): number {
	const context = measurer()
	const size = Number.parseFloat(style.fontSize)
	if (!context) return size * 0.8
	context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
	const metrics = context.measureText('Hg')
	return metrics.fontBoundingBoxAscent || size * 0.8
}

/**
 * The decoration lines of a text node: those of its ancestors up to the root of the text. CSS
 * decorations are propagated to the descendants, not inherited, so the parent of a text inside
 * `<s><strong>` reports none (text-marks, design D6).
 */
function decorationOf(node: Text, root: Element): string {
	const lines = new Set<string>()
	for (let el = node.parentElement; el; el = el.parentElement) {
		for (const line of ['underline', 'line-through']) {
			if (getComputedStyle(el).textDecorationLine.includes(line)) lines.add(line)
		}
		if (el === root) break
	}
	return [...lines].join(' ')
}

function textElement(
	style: CSSStyleDeclaration,
	decoration: string,
	text: string,
	xs: number[],
	baseline: number,
): SVGElement {
	const node = document.createElementNS(SVG_NS, 'text')
	node.setAttribute('xml:space', 'preserve')
	node.setAttribute('x', xs.map(numberText).join(' '))
	node.setAttribute('y', numberText(baseline))
	node.setAttribute('font-family', style.fontFamily)
	node.setAttribute('font-size', style.fontSize)
	node.setAttribute('font-weight', style.fontWeight)
	node.setAttribute('font-style', style.fontStyle)
	node.setAttribute('fill', style.color)
	if (decoration !== '') node.setAttribute('text-decoration', decoration)
	node.textContent = text
	return node
}

/** The runs of one text node: its characters grouped by line, each at its laid out x. */
function runsOf(
	node: Text,
	root: Element,
	origin: Origin,
	offset: { x: number; y: number },
): SVGElement[] {
	const parent = node.parentElement
	if (!parent) return []
	const style = getComputedStyle(parent)
	const decoration = decorationOf(node, root)
	const ascent = ascentOf(style)
	const range = document.createRange()
	const runs: SVGElement[] = []
	let line: { top: number; text: string; xs: number[] } | null = null
	const flush = () => {
		if (line && line.text.trim() !== '') {
			runs.push(textElement(style, decoration, line.text, line.xs, line.top + ascent))
		}
		line = null
	}
	let at = 0
	for (const char of node.data) {
		range.setStart(node, at)
		range.setEnd(node, at + char.length)
		at += char.length
		const rect = range.getClientRects()[0]
		if (!rect || rect.width === 0) continue
		const top = rect.top - origin.top + offset.y
		if (line === null || Math.abs(top - line.top) > 1) {
			flush()
			line = { top, text: '', xs: [] }
		}
		line.text += char
		for (let i = 0; i < char.length; i++) line.xs.push(rect.left - origin.left + offset.x)
	}
	flush()
	return runs
}

/** The marker of a list item: a disc left of its first line, as the outside marker of the board. */
function bullet(item: HTMLElement, origin: Origin, offset: { x: number; y: number }): SVGElement {
	const style = getComputedStyle(item)
	const size = Number.parseFloat(style.fontSize)
	const first = item.getClientRects()[0]
	const circle = document.createElementNS(SVG_NS, 'circle')
	const top = (first?.top ?? 0) - origin.top + offset.y
	circle.setAttribute('cx', numberText((first?.left ?? 0) - origin.left + offset.x - size * 0.6))
	circle.setAttribute('cy', numberText(top + (size * 1.3) / 2))
	circle.setAttribute('r', numberText(size * 0.17))
	circle.setAttribute('fill', style.color)
	return circle
}

let clips = 0

/**
 * The SVG that stands for the text `foreignObject` of a shape: a group, clipped to the area of the
 * text when the board clips it, with the text runs and the list markers.
 */
export function svgTextOf(live: Element): SVGElement | null {
	const area = {
		x: Number(live.getAttribute('x')),
		y: Number(live.getAttribute('y')),
		w: Number(live.getAttribute('width')),
		h: Number(live.getAttribute('height')),
	}
	const source = live.querySelector('.rich-text')
	if (!(source instanceof HTMLElement)) return null
	const host = document.createElement('div')
	host.style.cssText =
		'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;overflow:visible'
	const copy = source.cloneNode(true) as HTMLElement
	copy.removeAttribute('data-testid')
	copy.style.visibility = 'inherit'
	host.append(copy)
	document.body.append(host)
	try {
		const box = copy.getBoundingClientRect()
		const origin = { left: box.left, top: box.top }
		// A label shifted by a margin in its area (the label of a connector, laid out in its
		// maximum width) is drawn shifted on the board: its runs are shifted the same.
		const margin = getComputedStyle(copy)
		const offset = {
			x: area.x + (Number.parseFloat(margin.marginLeft) || 0),
			y: area.y + (Number.parseFloat(margin.marginTop) || 0),
		}
		const group = document.createElementNS(SVG_NS, 'g')
		group.setAttribute('data-part', 'label')
		const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT)
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			group.append(...runsOf(node as Text, copy, origin, offset))
		}
		for (const item of copy.querySelectorAll('ul > li')) {
			if (item instanceof HTMLElement) group.append(bullet(item, origin, offset))
		}
		if (copy.style.overflow !== 'hidden') return group
		// The board cuts a label at the edge of its area.
		const id = `export-clip-${++clips}`
		const clip = document.createElementNS(SVG_NS, 'clipPath')
		clip.setAttribute('id', id)
		const rect = document.createElementNS(SVG_NS, 'rect')
		rect.setAttribute('x', numberText(area.x))
		rect.setAttribute('y', numberText(area.y))
		rect.setAttribute('width', numberText(area.w))
		rect.setAttribute('height', numberText(area.h))
		clip.append(rect)
		const clipped = document.createElementNS(SVG_NS, 'g')
		clipped.setAttribute('data-part', 'label')
		group.removeAttribute('data-part')
		clipped.append(clip, group)
		group.setAttribute('clip-path', `url(#${id})`)
		return clipped
	} finally {
		host.remove()
	}
}
