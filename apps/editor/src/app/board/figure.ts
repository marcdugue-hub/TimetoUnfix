import type { Avatar, AvatarSpec, IconSpec, ShapeDef, Stage } from '../../core-pkg/board'
import { darkerTone } from '../colors'
import { iconNode } from '../icons'
import { pictogramColor } from '../icons/contrast'
import { faceNode, hasFace } from '../icons/faces'
import { iconPlacement } from '../icons/placement'
import {
	badgeColor,
	badgeGeometry,
	ICON_GLYPH_SHARE,
	NUMBER_COLOR,
	numberFontSize,
	stageOf,
} from './badge'
import { freeShapeAttributes, pointsAttribute, polygonPoints, type ShapeStyle } from './shapes'
import { LETTER_SHARE, starAttribute } from './star'
import { teamGeometry } from './team'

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

function circleGeometry(w: number, h: number, ratio = 1) {
	return { cx: w / 2, cy: h / 2, r: (Math.min(w, h) * ratio) / 2 }
}

/** The inner lines meet the straight edge or the rounded corner above and below them. */
function insetLines(
	w: number,
	h: number,
	inset: number,
	attributes: Record<string, string | number>,
): SVGLineElement[] {
	const x = Math.min(inset, w / 2)
	const radius = Number(attributes.rx ?? 0)
	const cornerX = Math.max(0, radius - x)
	const y = radius - Math.sqrt(radius ** 2 - cornerX ** 2)
	const stroke = Object.fromEntries(
		Object.entries(attributes).filter(([name]) => name.startsWith('stroke')),
	)
	return [x, w - x].map((x) =>
		svg('line', { ...stroke, 'data-part': 'subprocess-inset', x1: x, x2: x, y1: y, y2: h - y }),
	)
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
		case 'ringWithDisc':
			return svg('circle', { ...attrs, ...circleGeometry(w, h) })
		case 'roundedRect':
			return svg('rect', { ...attrs, width: w, height: h, rx: p.radius })
		case 'rect':
		case 'insetRect':
			return svg('rect', { ...attrs, width: w, height: h })
		// The diamond and the triangle of the free shapes (shapes-core, design D2).
		case 'diamond':
		case 'triangle':
			return svg('polygon', {
				...attrs,
				points: pointsAttribute(polygonPoints(p.type, w, h)),
			})
		case 'star8':
			return svg('polygon', { ...attrs, points: starAttribute(w, h) })
		case 'team':
			// A stamp is drawn by `teamLayer`; its box is what the outline and the fill follow.
			return svg('rect', { ...attrs, width: w, height: h })
		case 'badge':
			// The dark disc of a badge; the number and the icon are added by `badgeLayer`.
			return svg('ellipse', {
				...attrs,
				cx: w / 2,
				cy: h / 2,
				rx: Math.min(w, h) / 2,
				ry: Math.min(w, h) / 2,
			})
		case 'connector':
			// A connector is an open line through the points of its route, which its box does not
			// give (connectors-model, design D12): no figure from the box alone.
			return svg('path', { ...attrs, d: '' })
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
 * for a tile, so that a small drawing keeps the look of its pattern. `fill` is the fill the shape
 * holds, read only by a kind that takes it from the shape (the Post-it): its figure is then filled
 * with it, and bordered with a tone of it slightly darker (spec `shape-definitions`, postit-colors
 * design D2 and D4). A tile passes nothing, so it shows the defaults of its kind. `badge` is the
 * number and the stage table of a lifecycle badge, read only by the kind whose primitive is the
 * badge (the tile passes the first stage). `options.rim` is the stroke width of the rim of a Forum
 * in screen pixels, for the miniature of the legend, which needs a wider band than a shape; absent,
 * the rim is `RIM_WIDTH * scale` as on the board.
 */
export function figure(
	def: ShapeDef | undefined,
	w: number,
	h: number,
	selected: boolean,
	scale = 1,
	fill?: string,
	badge?: BadgeInput,
	options: { rim?: number } = {},
	shapeStyle: ShapeStyle = {},
): SVGElement[] {
	if (!def) return []
	const { style } = def
	const base = {
		'vector-effect': 'non-scaling-stroke',
		'stroke-width': style.strokeWidth * scale,
	}
	if (selected) {
		const dashed: Record<string, string> =
			def.primitive.type === 'ellipse' || def.primitive.type === 'ringWithDisc'
				? {}
				: { 'stroke-dasharray': SELECTED_DASH }
		// A star, a badge and a team stamp are selected and hit by their box, not by their points,
		// their disc or their circle: the outline is the box.
		const outline =
			def.primitive.type === 'star8' ||
			def.primitive.type === 'badge' ||
			def.primitive.type === 'team'
				? svg('rect', {
						...base,
						...dashed,
						stroke: SELECTION_COLOR,
						fill: 'none',
						width: w,
						height: h,
					})
				: primitive(def, w, h, { ...base, ...dashed, stroke: SELECTION_COLOR, fill: 'none' })
		return [outline]
	}
	if (def.primitive.type === 'badge') return badgeLayer(w, h, badge ?? { number: 1, stages: [] })
	if (def.primitive.type === 'team') {
		const { dashed, longArrows } = def.primitive
		return teamLayer(w, h, dashed, longArrows, def.style.fill ?? '#ffffff', def.style.stroke)
	}
	// A kind with no surface (no fill, no outline, no rim) draws no figure: only its text is
	// visible, and the selection outline while it is selected (free-text, design D5); its text is
	// then the body that casts its shadow (`shadow.ts`, `bodyOf`). Read from the style, not from
	// the key, so the palette tile can show it too.
	if (style.fill === undefined && style.stroke === 'none' && !style.rim) return []
	// A free shape: its own stroke, width, dash, fill and corner radius over the defaults of its
	// kind, and no darker border from its fill (spec `shapes`, design D4).
	if (def.draw) {
		// The outline is in document units: it follows the zoom and the scale of an export, unlike
		// the outline of an unFIX element (shape-style, design D6).
		const attrs = freeShapeAttributes(def, fill, shapeStyle, w, h)
		const body = primitive(def, w, h, attrs)
		body.setAttribute('data-part', 'body')
		const p = def.primitive
		if (p.type === 'ringWithDisc') {
			body.setAttribute('fill', 'none')
			const disc = svg('circle', {
				...circleGeometry(w, h, p.innerRatio),
				fill: attrs.fill ?? 'none',
				'data-part': 'flowchart-disc',
			})
			return [body, disc]
		}
		if (p.type === 'insetRect') return [body, ...insetLines(w, h, p.inset, attrs)]
		return [body]
	}
	// The fill of the shape replaces the pair of the kind, and its border follows the fill. A fill
	// the tone cannot be computed from keeps the border of the kind (design D4).
	const held = style.fillSource === 'shapeOrKind' && fill !== undefined && fill !== ''
	const tone = held ? darkerTone(fill) : undefined
	if (style.rim) {
		// The double outline of a Forum (V7): the pastel rim under, then the card that hides the
		// inside half of it, then the black line on the edge, so that the black is the inner line.
		const rim = primitive(def, w, h, {
			...base,
			'stroke-width': options.rim ?? RIM_WIDTH * scale,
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
		stroke: tone ?? style.stroke,
		fill: (held ? fill : style.fill) ?? 'none',
		...(style.dash && { 'stroke-dasharray': scaled(style.dash, scale) }),
		...(style.linecap && { 'stroke-linecap': style.linecap }),
	})
	body.setAttribute('data-part', 'body')
	// The letter of a kind that has one (the star): white, centered, fixed whatever the language.
	if (def.letter) return [body, letterNode(def.letter, w, h)]
	return [body]
}

/**
 * A Teaming Option stamp in a box of `w` by `h` (cards 111 to 114; spec `teaming-options`, design
 * D2): the circle, plain or dashed, four black dots inside it and an arrow on each side. Each part
 * carries a `data-part` and its data (`data-dashed`, `data-length`, `data-side`), so that a test
 * reads the drawing and never a pixel. The lines are in document units, so the dashes follow the
 * box.
 */
export function teamLayer(
	w: number,
	h: number,
	dashed: boolean,
	longArrows: boolean,
	fill: string,
	ink: string,
): SVGElement[] {
	const g = teamGeometry(w, h, dashed, longArrows)
	const circle = svg('circle', {
		cx: g.circle.cx,
		cy: g.circle.cy,
		r: g.circle.r,
		fill,
		stroke: ink,
		'stroke-width': g.circle.width,
		...(g.circle.dash !== undefined && { 'stroke-dasharray': `${g.circle.dash} ${g.circle.dash}` }),
	})
	circle.setAttribute('data-part', 'team-circle')
	circle.setAttribute('data-dashed', String(dashed))
	const nodes: SVGElement[] = [circle]
	for (const dot of g.dots) {
		const node = svg('circle', { cx: dot.cx, cy: dot.cy, r: dot.r, fill: ink, stroke: 'none' })
		node.setAttribute('data-part', 'team-dot')
		nodes.push(node)
	}
	for (const a of g.arrows) {
		const sign = a.side === 'left' ? -1 : 1
		const neck = a.tip.x - sign * a.head
		const group = svg('g', { 'pointer-events': 'none' })
		group.setAttribute('data-part', 'team-arrow')
		group.setAttribute('data-side', a.side)
		group.setAttribute('data-length', String(a.length))
		group.append(
			svg('line', {
				x1: a.tail.x,
				y1: a.tail.y,
				x2: neck,
				y2: a.tip.y,
				stroke: ink,
				'stroke-width': a.shaft,
			}),
			svg('polygon', {
				points: `${a.tip.x},${a.tip.y} ${neck},${a.tip.y - a.headBase / 2} ${neck},${a.tip.y + a.headBase / 2}`,
				fill: ink,
				stroke: 'none',
			}),
		)
		nodes.push(group)
	}
	return nodes
}

/** The number of a lifecycle badge and the stage table it is drawn from. */
export interface BadgeInput {
	number: number
	stages: readonly Stage[]
	/**
	 * Draw the numeral 1 as a vector stroke instead of text: a palette tile shows no text at all,
	 * not even a figure (spec `icon-toolbar`, "The toolbar shows icons, not text").
	 */
	vector?: boolean
}

/**
 * A lifecycle badge in a box of `w` by `h` (A3 to A5, `docs/business_needs/unfix/02-lire-le-schema.md`; spec
 * `lifecycle-badges`, design D4): a dark disc, the number in white centred on it and, for the
 * numbers of the stage table, a small round icon touching its edge at the bottom left. Above the
 * last stage the disc is neutral and no icon is drawn. Each part carries a `data-part` and the icon
 * its `data-icon`, so that a test reads the drawing and never a pixel.
 */
export function badgeLayer(
	w: number,
	h: number,
	{ number, stages, vector }: BadgeInput,
): SVGElement[] {
	const { disc, icon } = badgeGeometry(w, h)
	const stage = stageOf(number, stages)
	const color = badgeColor(number, stages)
	const body = svg('circle', { cx: disc.cx, cy: disc.cy, r: disc.r, fill: color, stroke: 'none' })
	body.setAttribute('data-part', 'badge-disc')
	const text = String(number)
	const size = numberFontSize(disc.r, text.length)
	const digits =
		vector && text === '1'
			? numeralOne(disc.cx, disc.cy, size)
			: svg('text', {
					x: disc.cx,
					y: disc.cy,
					'text-anchor': 'middle',
					'dominant-baseline': 'central',
					'font-size': size,
					'font-weight': 700,
					'font-family': 'system-ui, -apple-system, "Segoe UI", sans-serif',
					fill: NUMBER_COLOR,
					'pointer-events': 'none',
				})
	digits.setAttribute('data-part', 'badge-number')
	if (digits.tagName.toLowerCase() === 'text') digits.textContent = text
	else digits.setAttribute('data-numeral', text)
	const nodes: SVGElement[] = [body, digits]
	if (stage) {
		const group = svg('g', { 'pointer-events': 'none' })
		group.setAttribute('data-part', 'badge-icon')
		group.setAttribute('data-icon', stage.icon)
		group.append(
			svg('circle', {
				cx: icon.cx,
				cy: icon.cy,
				r: icon.r,
				fill: '#ffffff',
				stroke: stage.color,
				'stroke-width': icon.r * 0.12,
			}),
		)
		const size = icon.r * 2 * ICON_GLYPH_SHARE
		const glyph = pictogram(
			stage.icon,
			{ x: icon.cx - size / 2, y: icon.cy - size / 2 },
			size,
			stage.color,
		)
		if (glyph) {
			// The group carries the part and the key: the nested drawing is not another part.
			glyph.removeAttribute('data-part')
			glyph.removeAttribute('data-icon')
			group.append(glyph)
		}
		nodes.push(group)
	}
	return nodes
}

/**
 * The numeral 1 drawn as a stroke, centred on (`cx`, `cy`) at a font size of `size`: a flag and a
 * stem. It is what a palette tile shows, since a tile holds no text (spec `icon-toolbar`).
 */
function numeralOne(cx: number, cy: number, size: number): SVGElement {
	const x = (n: number) => cx + n * size
	const y = (n: number) => cy + n * size
	const node = svg('path', {
		d: `M ${x(-0.22)} ${y(-0.22)} L ${x(0.08)} ${y(-0.46)} L ${x(0.08)} ${y(0.46)}`,
		fill: 'none',
		stroke: NUMBER_COLOR,
		'stroke-width': size * 0.16,
		'stroke-linecap': 'round',
		'stroke-linejoin': 'round',
		'pointer-events': 'none',
	})
	return node
}

/** The white letter of a star, centered in its box, at the share of the box height of design D2. */
function letterNode(letter: string, w: number, h: number): SVGElement {
	const node = svg('text', {
		x: w / 2,
		y: h / 2,
		'text-anchor': 'middle',
		'dominant-baseline': 'central',
		'font-size': Math.min(w, h) * LETTER_SHARE,
		'font-weight': 700,
		'font-family': 'system-ui, -apple-system, "Segoe UI", sans-serif',
		fill: '#ffffff',
		'pointer-events': 'none',
	})
	node.setAttribute('data-part', 'letter')
	node.textContent = letter
	return node
}

/**
 * The fill of a shape inside its figure: the primitive of the kind, filled with `color` and with
 * no stroke, drawn before the outline so that the pattern of the type stays visible over it, and
 * before the members, which the paint order draws in front of their Base (base-toolbar, design D5).
 * Only a kind whose definition gives no fill draws one; a kind that has its own fill keeps ignoring
 * the field of the shape. It takes no pointer event: the fill is not part of the hit area, which
 * the core decides.
 */
export function fillLayer(
	def: ShapeDef | undefined,
	w: number,
	h: number,
	color: string,
): SVGElement[] {
	if (!def || color === '') return []
	const node = primitive(def, w, h, { fill: color, stroke: 'none', 'pointer-events': 'none' })
	node.setAttribute('data-part', 'fill')
	return [node]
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

/** The white a disc defaults to, and what selecting White clears the field to. */
export const DISC_FILL = '#ffffff'
/** The radius the disc adds around the pictogram, in document units (icon-discs, design D3). */
export const DISC_PADDING = 4

/** The diameter of the disc behind a pictogram drawn at `scale` (1 for a shape, smaller for a tile). */
export function discDiameter(icon: Pick<IconSpec, 'size'>, scale = 1): number {
	return (icon.size + 2 * DISC_PADDING) * scale
}

/**
 * The disc behind a pictogram of `size` whose box starts at `at`: a circle centered on the
 * pictogram, filled with `color`, with no stroke and no pointer event, so that a press on it acts
 * on the shape under it. Its diameter is the one of `discDiameter` unless the caller gives one (a
 * palette tile, in the proportion of its shape). The pictogram keeps its size and its anchor (V5 in
 * `docs/business_needs/unfix/02-lire-le-schema.md`); only the disc is added around it.
 */
export function discNode(
	at: { x: number; y: number },
	size: number,
	color: string,
	diameter: number = size + 2 * DISC_PADDING,
): SVGElement {
	const node = svg('circle', {
		cx: at.x + size / 2,
		cy: at.y + size / 2,
		r: diameter / 2,
		fill: color,
		stroke: 'none',
		'pointer-events': 'none',
	})
	node.setAttribute('data-part', 'icon-disc')
	return node
}

/**
 * The pictogram of a kind, at its size and its anchor, in a box of `w` by `h`, over the disc that
 * carries its colour (icon-discs, design D3), back to front: the disc, the backing of a house and
 * the pictogram. A pictogram that sits astride the outline (the house of a Base) has a backing
 * drawn under it as a filled copy, in the colour of the disc, so that the outline is hidden behind
 * the house instead of crossing its drawing, as in the kit. The pictogram turns white when the disc
 * is dark (design D4).
 */
export function iconLayer(
	def: ShapeDef | undefined,
	w: number,
	h: number,
	discColor: string = DISC_FILL,
): SVGElement[] {
	const spec = def?.icon
	if (!spec) return []
	const at = iconPlacement(spec, w, h)
	const color = pictogramColor(spec.color, discColor)
	const node = pictogram(spec.key, at, spec.size, color)
	if (!node) return []
	node.setAttribute('data-icon-color', color)
	const nodes: SVGElement[] = [discNode(at, spec.size, discColor)]
	if (spec.anchor === 'bottomCenterOnEdge') {
		const backing = pictogram(spec.key, at, spec.size, discColor)
		if (backing) {
			backing.setAttribute('fill', 'currentColor')
			backing.setAttribute('data-part', 'icon-backing')
			backing.removeAttribute('data-icon')
			nodes.push(backing)
		}
	}
	nodes.push(node)
	return nodes
}

/**
 * The house of a marker inside its ring (spec `base-marker`, design D5): centred in the box, at the
 * share of the smaller side that its kind gives, on the disc that carries the colour of the shape,
 * so that the icon colour button keeps acting on it. The house no longer sits astride an outline,
 * so it has no backing.
 */
export function markerLayer(
	def: ShapeDef | undefined,
	w: number,
	h: number,
	discColor: string = DISC_FILL,
): SVGElement[] {
	const icon = def?.icon
	const share = def?.marker?.iconShare
	if (!icon || share === undefined) return []
	const size = Math.min(w, h) * share
	const at = { x: (w - size) / 2, y: (h - size) / 2 }
	const color = pictogramColor(icon.color, discColor)
	const node = pictogram(icon.key, at, size, color)
	if (!node) return []
	node.setAttribute('data-icon-color', color)
	return [discNode(at, size, discColor), node]
}

/**
 * The figure of the Frame tile (spec `icon-toolbar`, change `frames`, design D10): a 16:9 rectangle
 * with no fill and a dashed outline in the blue of the interface, and a short bar of the same blue
 * above its top left corner standing for the name. `side` is the inner side of the tile.
 */
export function frameTile(side: number): SVGElement[] {
	const w = side
	const h = (side * 9) / 16
	const y = (side - h) / 2 + 2
	const rect = svg('rect', {
		x: 0,
		y,
		width: w,
		height: h,
		fill: 'none',
		stroke: SELECTION_COLOR,
		'stroke-width': 1.5,
		'stroke-dasharray': '3 2',
	})
	rect.setAttribute('data-part', 'tile-frame')
	const bar = svg('line', {
		x1: 0,
		y1: y - 3,
		x2: side * 0.4,
		y2: y - 3,
		stroke: SELECTION_COLOR,
		'stroke-width': 2,
	})
	bar.setAttribute('data-part', 'tile-frame-name')
	return [rect, bar]
}
