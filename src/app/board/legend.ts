import type { Key } from '../../i18n'

/**
 * The legend (spec `legend`, design D7): the pure part of its drawing. The numbers come from the
 * `layout` part of the definition of the legend (width 300, padding 12, header 32, row 28, cell
 * 24), so a unit test checks the arithmetic without a browser. The core owns the rows and the
 * height of the box; the page only lays the lines out in it.
 */

export interface LegendLayout {
	width: number
	padding: number
	header: number
	row: number
	cell: number
}

/** The ids of the two rows that stand for a role and not for a kind (`legend.rs`). */
export const LEAD_ROW = 'lead'
export const BASE_MARKER_ROW = 'baseMarker'

/** Space between the miniature and the name, in document units (an editor choice). */
export const NAME_GAP = 8

export interface Box {
	x: number
	y: number
	w: number
	h: number
}

export interface RowGeometry {
	/** The top of the line. */
	top: number
	/** The cell of the miniature: its top left corner and its side. */
	cell: { x: number; y: number; size: number }
	/** The left end and the middle of the name. */
	name: { x: number; y: number }
}

export interface LegendGeometry {
	width: number
	/** The height of the box: the same sum as the core's `LegendLayout::height`. */
	height: number
	/** The left end and the middle of the header. */
	header: { x: number; y: number }
	rows: RowGeometry[]
	/** The line of an empty legend: where the first row would be. */
	empty: { x: number; y: number }
	/** Where the names are cut: from the end of the cell to the right padding. */
	clip: Box
}

/**
 * Where the lines of a legend of `rows` rows go: the header at the padding, then one line per row
 * (or the empty line), the miniature in a square cell and the name after it. A name is cut at the
 * right padding and never widens the card.
 */
export function legendGeometry(layout: LegendLayout, rows: number): LegendGeometry {
	const { width, padding, header, row, cell } = layout
	const lines = Math.max(1, rows)
	const first = padding + header
	const nameX = padding + cell + NAME_GAP
	const height = 2 * padding + header + row * lines
	return {
		width,
		height,
		header: { x: padding, y: padding + header / 2 },
		rows: Array.from({ length: rows }, (_, i) => {
			const top = first + i * row
			return {
				top,
				cell: { x: padding, y: top + (row - cell) / 2, size: cell },
				name: { x: nameX, y: top + row / 2 },
			}
		}),
		empty: { x: padding, y: first + row / 2 },
		clip: { x: nameX, y: 0, w: width - padding - nameX, h: height },
	}
}

/**
 * The box a kind of default size `size` takes in a square cell of side `cell`: the ratio of the
 * kind kept, the longer side filling the cell, centred in it.
 */
export function fitInCell(size: { w: number; h: number }, cell: number): Box {
	const k = cell / Math.max(size.w, size.h)
	const w = size.w * k
	const h = size.h * k
	return { x: (cell - w) / 2, y: (cell - h) / 2, w, h }
}

/** What a row needs to be named: its key and, for a lifecycle stage, its number. */
export interface Nameable {
	number?: number
	nameKey: string
}

/**
 * The name of a row, in the language `tr` translates to. A type or a marker is the text of its key;
 * a stage from 1 to 10 reads "Stage 3: Formation" and a stage above the tenth, which has no name,
 * reads "Stage 12".
 */
export function rowName(row: Nameable, tr: (key: Key) => string): string {
	const key = row.nameKey as Key
	if (row.number === undefined) return tr(key)
	const n = String(row.number)
	if (key === 'badge.nameAbove') return tr(key).replace('{n}', n)
	return tr('legend.stage').replace('{n}', n).replace('{name}', tr(key))
}

/** The size of the header of a legend whose names are drawn at `nameSize`: 14 for 12, rounded. */
export function legendHeaderSize(nameSize: number): number {
	void nameSize
	throw new Error('not implemented')
}
