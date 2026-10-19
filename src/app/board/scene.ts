import type { Camera, Delta, Outline, Shape } from '../../core-pkg/board'

const SVG_NS = 'http://www.w3.org/2000/svg'
const SELECTION_COLOR = '#2f80ed'
/** Value Stream Crew color (V2 in unfix/02-lire-le-schema.md), a placeholder bar color. */
const BAR_FILL = '#fad45a'

function svg<K extends keyof SVGElementTagNameMap>(
	tag: K,
	attrs: Record<string, string | number> = {},
): SVGElementTagNameMap[K] {
	const node = document.createElementNS(SVG_NS, tag)
	for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value))
	return node
}

function degrees(radians: number): number {
	return (radians * 180) / Math.PI
}

function placement(s: { x: number; y: number; rotation: number }): string {
	return `translate(${s.x} ${s.y}) rotate(${degrees(s.rotation)})`
}

function geometry(kind: Shape['kind'], w: number, h: number, selected: boolean): SVGElement {
	const common = {
		'vector-effect': 'non-scaling-stroke',
		'stroke-width': 2,
		stroke: selected ? SELECTION_COLOR : '#000',
	}
	if (kind === 'base') {
		return svg('ellipse', { ...common, cx: w / 2, cy: h / 2, rx: w / 2, ry: h / 2, fill: 'none' })
	}
	return svg('rect', {
		...common,
		width: w,
		height: h,
		rx: 6,
		fill: selected ? 'none' : BAR_FILL,
		...(selected ? { 'stroke-dasharray': '6 4' } : {}),
	})
}

interface Drawn {
	node: SVGGElement
	signature: string
}

/**
 * Draws the deltas of the core as SVG. It decides nothing: positions, order and selection come
 * from the core. Elements are keyed by shape id and only touched when their signature changes.
 */
export class Scene {
	private readonly camera: SVGGElement
	private readonly shapes: SVGGElement
	private readonly overlay: SVGGElement
	private readonly drawn = new Map<string, Drawn>()
	private readonly outlines = new Map<string, Drawn>()
	private cameraSignature = ''

	constructor(root: SVGSVGElement) {
		this.camera = svg('g')
		this.shapes = svg('g')
		this.overlay = svg('g', { 'pointer-events': 'none' })
		this.camera.append(this.shapes, this.overlay)
		root.replaceChildren(this.camera)
	}

	apply(delta: Delta): void {
		if (delta.reset) {
			this.shapes.replaceChildren()
			this.drawn.clear()
		}
		for (const id of delta.removed) {
			this.drawn.get(id)?.node.remove()
			this.drawn.delete(id)
		}
		for (const shape of delta.changed) this.drawShape(shape)
		if (delta.order)
			for (const id of delta.order) {
				const node = this.drawn.get(id)?.node
				if (node) this.shapes.append(node)
			}
		this.drawOutlines(delta.selection)
		this.drawCamera(delta.camera)
	}

	private drawShape(s: Shape): void {
		const rotation = s.rotation ?? 0
		const signature = `${s.x},${s.y},${s.w},${s.h},${rotation}`
		let entry = this.drawn.get(s.id)
		if (!entry) {
			const node = svg('g', { 'data-shape-id': s.id, 'data-kind': s.kind })
			node.setAttribute('data-testid', `shape-${s.id}`)
			node.append(geometry(s.kind, s.w, s.h, false))
			this.shapes.append(node)
			entry = { node, signature: '' }
			this.drawn.set(s.id, entry)
		}
		if (entry.signature === signature) return
		entry.signature = signature
		entry.node.setAttribute('transform', placement({ ...s, rotation }))
		entry.node.replaceChildren(geometry(s.kind, s.w, s.h, false))
	}

	private drawOutlines(selection: Outline[]): void {
		const keep = new Set(selection.map((o) => o.id))
		for (const [id, entry] of this.outlines) {
			if (keep.has(id)) continue
			entry.node.remove()
			this.outlines.delete(id)
		}
		for (const o of selection) {
			const signature = `${o.x},${o.y},${o.w},${o.h},${o.rotation}`
			let entry = this.outlines.get(o.id)
			if (!entry) {
				const node = svg('g', { 'data-outline-for': o.id })
				node.setAttribute('data-testid', `selection-${o.id}`)
				this.overlay.append(node)
				entry = { node, signature: '' }
				this.outlines.set(o.id, entry)
			}
			if (entry.signature === signature) continue
			entry.signature = signature
			entry.node.setAttribute('transform', placement(o))
			entry.node.replaceChildren(geometry(o.kind, o.w, o.h, true))
		}
	}

	private drawCamera(c: Camera): void {
		const signature = `${c.x},${c.y},${c.zoom}`
		if (signature === this.cameraSignature) return
		this.cameraSignature = signature
		this.camera.setAttribute('transform', `scale(${c.zoom}) translate(${-c.x} ${-c.y})`)
	}
}
