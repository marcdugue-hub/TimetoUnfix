import type { LegendRow, ShapeDef, Stage } from '../../core-pkg/board'
import type { Key } from '../../i18n'
import { avatarLayer, figure, markerLayer, svg } from './figure'
import {
	BASE_MARKER_ROW,
	fitInCell,
	LEAD_ROW,
	type LegendLayout,
	legendGeometry,
	legendHeaderSize,
	rowName,
} from './legend'

/** The lines and dashes of a miniature are lighter than those of a shape, as for a palette tile. */
const SCALE = 0.6
/**
 * The stroke width of the colored rim of a Forum miniature, in screen pixels. The band that shows
 * beyond the black line (1.2 pixels at the scale of a miniature) is (8 - 1.2) / 2 = 3.4 pixels.
 */
const LEGEND_RIM_WIDTH = 8
/** The corner radius of the Crew square, in document units: 25 % of the side, as on the bars. */
const LEGEND_CREW_RADIUS = 6
const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif'
/** The text colour of the interface, as the other drawings of the board write it. */
const INK = '#1f1f1f'

export interface LegendInput {
	/** The id of the legend shape: it names its clip path, so that two legends never share one. */
	id: string
	/** The definition of the legend and its layout numbers. */
	def: ShapeDef
	layout: LegendLayout
	/** Every definition, by key: a miniature is drawn from the definition of its kind. */
	definitions: ReadonlyMap<string, ShapeDef>
	stages: readonly Stage[]
	rows: readonly LegendRow[]
	/** The box of the legend, as the core settled it. */
	w: number
	h: number
	/** The interface text in the language of the document. */
	tr: (key: Key) => string
	/**
	 * The size of the names of the rows: the legend size of the document, 12 with none (change
	 * `text-size-defaults`, design D8). The header is drawn at that size times 14 / 12.
	 */
	nameSize: number
}

function text(
	content: string,
	at: { x: number; y: number },
	size: number,
	weight: number,
	part: string,
): SVGElement {
	const node = svg('text', {
		x: at.x,
		y: at.y,
		'dominant-baseline': 'central',
		'font-size': size,
		'font-weight': weight,
		'font-family': FONT,
		fill: INK,
		'pointer-events': 'none',
	})
	node.setAttribute('data-part', part)
	node.textContent = content
	return node
}

/**
 * The miniature of a row in the cell of 24 by 24: drawn by the same functions as the shape it
 * stands for, so the legend cannot show a symbol drawn differently from the board. A kind keeps
 * the ratio of its default size and is centred in the cell; the Lead row is the disc and the
 * double ring of a Lead with no face, and the Base marker row the ring and the house of a marker
 * with no name (spec `legend`, "The legend draws its rows with the figures of the shapes").
 */
function miniature(row: LegendRow, input: LegendInput): SVGElement[] {
	const { definitions, stages, layout } = input
	const cell = layout.cell
	if (row.kind === undefined) {
		if (row.id === LEAD_ROW) {
			const spec = [...definitions.values()].find((d) => d.avatar?.defaultLead)?.avatar
			if (!spec) return []
			return avatarLayer(spec, { face: spec.defaultFace, lead: true }, cell, cell).filter(
				(n) => n.getAttribute('data-part') !== 'face',
			)
		}
		if (row.id === BASE_MARKER_ROW) {
			const def = [...definitions.values()].find((d) => d.marker !== undefined)
			if (!def) return []
			return [...figure(def, cell, cell, false, SCALE), ...markerLayer(def, cell, cell)]
		}
		return []
	}
	const def = definitions.get(row.kind)
	if (!def) return []
	if (def.numbered) {
		return figure(def, cell, cell, false, 1, undefined, { number: row.number ?? 1, stages })
	}
	if (def.legendHeading === 'crew') {
		// Every Crew type is the same rounded square, drawn with the thick outline of a Crew (V2
		// and V3): the color alone tells the types apart, not the orientation on the board.
		const square: ShapeDef = {
			...def,
			primitive: { type: 'roundedRect', radius: LEGEND_CREW_RADIUS },
		}
		const box = fitInCell({ w: 1, h: 1 }, cell)
		const group = svg('g', { transform: `translate(${box.x} ${box.y})` })
		group.append(...figure(square, box.w, box.h, false))
		return [group]
	}
	const box = fitInCell(def.defaultSize, cell)
	const group = svg('g', { transform: `translate(${box.x} ${box.y})` })
	group.append(
		...figure(def, box.w, box.h, false, SCALE, undefined, undefined, { rim: LEGEND_RIM_WIDTH }),
	)
	return [group]
}

/** The drawing of a legend: its card, the body that casts the shadow, and the rest on top of it. */
export interface LegendDrawing {
	card: SVGElement[]
	rest: SVGElement[]
}

/**
 * The drawing of a legend in its box (spec `legend`, design D7): a white card with a thin grey
 * border, the header, then one line per row — the miniature and the name — or the line of the
 * empty legend. Each part carries a `data-part`, and a row its key, so that a test reads the
 * drawing and never a pixel. The names are cut at the edge of the card by a clip path and never
 * widen it. It draws no pictogram and no disc. The card is returned apart, so that the scene casts
 * the shadow of the card alone and the miniatures and the names cast none of their own (change
 * `image-shadow-rotation`, design D2).
 */
export function legendLayer(input: LegendInput): LegendDrawing {
	const { id, def, layout, rows, w, h, tr, nameSize } = input
	const geometry = legendGeometry(layout, rows.length)
	const card = figure(def, w, h, false)
	const clipId = `legend-clip-${id}`
	const clip = svg('clipPath', { id: clipId })
	// The names are cut at the right edge only: a size taller than a row is drawn beyond it, above
	// and below, and stays visible (design D8).
	clip.append(
		svg('rect', {
			x: geometry.clip.x,
			y: geometry.clip.y - nameSize,
			width: geometry.clip.w,
			height: h + 2 * nameSize,
		}),
	)
	clip.setAttribute('data-part', 'legend-clip')
	const header = text(
		tr(def.nameKey as Key),
		geometry.header,
		legendHeaderSize(nameSize),
		700,
		'legend-header',
	)
	const nodes: SVGElement[] = [clip, header]
	if (rows.length === 0) {
		const empty = text(tr('legend.empty'), geometry.empty, nameSize, 400, 'legend-empty')
		empty.setAttribute('clip-path', `url(#${clipId})`)
		nodes.push(empty)
		return { card, rest: nodes }
	}
	rows.forEach((row, i) => {
		const place = geometry.rows[i]
		if (!place) return
		const line = svg('g', { 'pointer-events': 'none' })
		line.setAttribute('data-part', 'legend-row')
		line.setAttribute('data-row', row.id)
		const cell = svg('g', { transform: `translate(${place.cell.x} ${place.cell.y})` })
		cell.setAttribute('data-part', 'legend-miniature')
		cell.append(...miniature(row, input))
		const name = text(rowName(row, tr), place.name, nameSize, 400, 'legend-name')
		name.setAttribute('clip-path', `url(#${clipId})`)
		line.append(cell, name)
		nodes.push(line)
	})
	return { card, rest: nodes }
}
