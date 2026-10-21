import type { Avatar, AvatarSpec, ShapeDef } from '../../core-pkg/board'
import { iconNode } from '../icons'
import { faceNode, hasFace } from '../icons/faces'
import { iconPlacement } from '../icons/placement'

/**
 * How a kind looks, drawn from its definition. The scene draws every shape with it and the
 * palette draws every tile with it, so that a tile cannot disagree with its shape (unfix-shapes-
 * icon-toolbar, design D8). Nothing here depends on the name of a kind: the primitive gives the
 * figure, the style the colors, the pattern and the rim.
 */

const SVG_NS = 'http://www.w3.org/2000/svg'
export const SELECTION_COLOR = '#2f80ed'
/** Dash of the outline of a selected shape that is not an ellipse, so its content shows through. */
const SELECTED_DASH = '6 4'
/** Width of the outer line of the double outline of a Forum, in pixels (the black line is 2). */
const RIM_WIDTH = 6

export function svg<K extends keyof SVGElementTagNameMap>(
	tag: K,
	attrs: Record<string, string | number> = {},
): SVGElementTagNameMap[K] {
	const node = document.createElementNS(SVG_NS, tag)
	for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value))
	return node
}

/** The primitive of a definition as one SVG element, with the attributes given. */
function primitive(
	def: ShapeDef,
	w: number,
	h: number,
	attrs: Record<string, string | number>,
): SVGElement {
	const p = def.primitive
	switch (p.type) {
		case 'ellipse':
			return svg('ellipse', { ...attrs, cx: w / 2, cy: h / 2, rx: w / 2, ry: h / 2 })
		case 'roundedRect':
			return svg('rect', { ...attrs, width: w, height: h, rx: p.radius })
		case 'rect':
			return svg('rect', { ...attrs, width: w, height: h })
	}
}

/** A dash pattern with every length multiplied, for the small drawings of the palette. */
function scaled(dash: string, k: number): string {
	return k === 1
		? dash
		: dash
				.split(/\s+/)
				.map((n) => String(Number(n) * k))
				.join(' ')
}

/**
 * The figure of a kind in a box of `w` by `h`, as the elements to put in a group, back to front.
 * A selected shape is drawn as the blue outline alone. `scale` shrinks the lines and the dashes
 * for a tile, so that a small drawing keeps the look of its pattern.
 */
export function figure(
	def: ShapeDef | undefined,
	w: number,
	h: number,
	selected: boolean,
	scale = 1,
): SVGElement[] {
	if (!def) return []
	const { style } = def
	const base = {
		'vector-effect': 'non-scaling-stroke',
		'stroke-width': style.strokeWidth * scale,
	}
	if (selected) {
		const dashed: Record<string, string> =
			def.primitive.type === 'ellipse' ? {} : { 'stroke-dasharray': SELECTED_DASH }
		return [primitive(def, w, h, { ...base, ...dashed, stroke: SELECTION_COLOR, fill: 'none' })]
	}
	if (style.rim) {
		// The double outline of a Forum (V7): the pastel rim under, then the card that hides the
		// inside half of it, then the black line on the edge, so that the black is the inner line.
		const rim = primitive(def, w, h, {
			...base,
			'stroke-width': RIM_WIDTH * scale,
			stroke: style.rim,
			fill: style.fill ?? 'none',
		})
		const card = primitive(def, w, h, { stroke: 'none', fill: style.fill ?? 'none' })
		const line = primitive(def, w, h, { ...base, stroke: style.stroke, fill: 'none' })
		rim.setAttribute('data-part', 'rim')
		card.setAttribute('data-part', 'card')
		line.setAttribute('data-part', 'line')
		return [rim, card, line]
	}
	const body = primitive(def, w, h, {
		...base,
		stroke: style.stroke,
		fill: style.fill ?? 'none',
		...(style.dash && { 'stroke-dasharray': scaled(style.dash, scale) }),
		...(style.linecap && { 'stroke-linecap': style.linecap }),
	})
	body.setAttribute('data-part', 'body')
	return [body]
}

/**
 * An avatar drawn in a box of `w` by `h` (a disc: the box is square): the disc, the double ring of
 * a Lead, and the face of the set at `faceShare` of the diameter, centered (avatar-smileys, design
 * D3). A Member has a plain disc (P1), a Lead a grey disc with two black rings (P2): the role is
 * carried by the disc and not by the face (H2). A face the set does not hold is drawn as the
 * default face; `data-glyph` says which one was drawn. The rings are in document units, so they
 * follow the zoom with the disc.
 */
export function avatarLayer(
	spec: AvatarSpec,
	avatar: Avatar | undefined,
	w: number,
	h: number,
): SVGElement[] {
	const lead = avatar?.lead === true
	const radius = Math.min(w, h) / 2
	const center = { cx: w / 2, cy: h / 2 }
	const nodes: SVGElement[] = []
	const disc = svg('ellipse', {
		...center,
		rx: w / 2,
		ry: h / 2,
		fill: lead ? spec.leadFill : spec.memberFill,
		stroke: 'none',
	})
	disc.setAttribute('data-part', 'disc')
	nodes.push(disc)
	if (lead) {
		// One ring on the edge of the disc, one inside it.
		for (const r of [radius - spec.ringWidth / 2, radius - spec.ringInset]) {
			const ring = svg('circle', {
				...center,
				r,
				fill: 'none',
				stroke: spec.ringColor,
				'stroke-width': spec.ringWidth,
			})
			ring.setAttribute('data-part', 'ring')
			nodes.push(ring)
		}
	}
	const wanted = avatar?.face ?? spec.defaultFace
	const glyph = hasFace(wanted) ? wanted : spec.defaultFace
	const face = faceNode(glyph)
	if (face) {
		const size = Math.min(w, h) * spec.faceShare
		face.setAttribute('x', String((w - size) / 2))
		face.setAttribute('y', String((h - size) / 2))
		face.setAttribute('width', String(size))
		face.setAttribute('height', String(size))
		face.setAttribute('pointer-events', 'none')
		face.setAttribute('data-part', 'face')
		face.setAttribute('data-glyph', glyph)
		nodes.push(face)
	}
	return nodes
}

/**
 * A pictogram placed in a box: a nested `<svg>` on the 24 by 24 grid of the set, at the size
 * given and `color` for its strokes. It takes no pointer event, so a press on it acts on the shape
 * under it.
 */
export function pictogram(
	key: string,
	at: { x: number; y: number },
	size: number,
	color: string,
): SVGElement | undefined {
	const node = iconNode(key)
	if (!node) return undefined
	node.setAttribute('x', String(at.x))
	node.setAttribute('y', String(at.y))
	node.setAttribute('width', String(size))
	node.setAttribute('height', String(size))
	node.setAttribute('style', `color:${color};overflow:visible`)
	node.setAttribute('pointer-events', 'none')
	node.setAttribute('data-part', 'icon')
	node.setAttribute('data-icon', key)
	return node
}

/** The color of the board (V1): the backing of a pictogram that sits on an outline. */
const BOARD_COLOR = '#f2f2f2'

/**
 * The pictogram of a kind, at its size and its anchor, in a box of `w` by `h`. A pictogram that
 * sits astride the outline (the house of a Base) has a backing of the color of the board, drawn
 * under it as a filled copy, so that the outline is hidden behind the house instead of crossing
 * its drawing, as in the kit.
 */
export function iconLayer(def: ShapeDef | undefined, w: number, h: number): SVGElement[] {
	const spec = def?.icon
	if (!spec) return []
	const at = iconPlacement(spec, w, h)
	const node = pictogram(spec.key, at, spec.size, spec.color)
	if (!node) return []
	if (spec.anchor !== 'bottomCenterOnEdge') return [node]
	const backing = pictogram(spec.key, at, spec.size, BOARD_COLOR)
	if (!backing) return [node]
	backing.setAttribute('fill', 'currentColor')
	backing.setAttribute('data-part', 'icon-backing')
	backing.removeAttribute('data-icon')
	return [backing, node]
}
