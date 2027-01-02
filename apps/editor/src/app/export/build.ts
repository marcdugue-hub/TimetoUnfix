import type { ExportFormat } from '../../core-pkg/board'
import type { ExportPart } from '../board/scene'
import { exportBox, type Rect } from './box'
import type { Choices } from './choices'
import { familiesUsed, fontFaceCss } from './fonts'
import { type Layer, rasterize } from './png'
import {
	type AssetLookup,
	defsMarkup,
	fileGroup,
	fontKeysOf,
	groupMarkup,
	pageRules,
} from './shapes'
import { checkSize, pixelSize } from './size'
import { assembleSvg, richTextCss } from './svg'

/**
 * What the export reads from the board (design D1): the shapes as the scene draws them, the
 * shadow filter they refer to, and the bytes of an asset. The gateway gives it; the export
 * module draws nothing of its own.
 */
export interface ExportSource {
	parts: readonly ExportPart[]
	/** The box of a scope that sets its own (a frame, design D12 of `frames`); else the parts'. */
	box?: Rect
	/** The rectangle the shapes are clipped to (a frame). */
	clip?: Rect
	shadowFilter: SVGElement | undefined
	assets: AssetLookup
	/** The blob URL of the picture of an asset, which a PNG draws pictures from (design D4). */
	pictureUrl: (assetId: string) => string | undefined
	/** The background color of the page the parts belong to (change `page-background`, D8). */
	backgroundColor?: string
}

/** The box of the export for these parts, or `null` when there is none (nothing to export). */
export function boxOfParts(parts: readonly ExportPart[]): Rect | null {
	return exportBox(parts)
}

/** The PNG would be over a limit at this scale: the dialog says it and the builder refuses it. */
export class TooLargeError extends Error {
	constructor() {
		super('The PNG would be too large')
	}
}

/** The XML declaration of the file. */
const DECLARATION = '<?xml version="1.0" encoding="UTF-8"?>\n'

/** A run of shapes copied for the file: the groups, the font keys of their texts, the shadow. */
export interface SnapshotRun {
	type: 'svg'
	groups: SVGGElement[]
	fontKeys: string[]
	shadow: boolean
}

/** A layer of a snapshot: a run of copied groups, or a picture drawn from its blob URL (PNG). */
export type SnapshotLayer =
	| SnapshotRun
	| { type: 'picture'; url: string; rect: Rect; angle: number; shadow: boolean }

/**
 * What an export needs of the board, read in one synchronous pass (change `pages-export`, design
 * D1): the box, the shadow filter, and the layers in paint order. An SVG has one run holding every
 * group; a PNG has runs with their texts as SVG text (read from the live layout) and the pictures
 * between them, the first layer always a run (it carries the background and the grid). Nothing in
 * it refers to a live node of the board any more, so the board may draw another page while the
 * file is built from it.
 */
export interface ExportSnapshot {
	box: Rect
	/** The rectangle the shapes are clipped to: the frame of a Frame export (`frames`). */
	clip?: Rect
	shadowFilter: SVGElement | undefined
	layers: SnapshotLayer[]
	/** The background color of the page of the snapshot; the board grey when absent. */
	backgroundColor?: string
}

/** A run of copies of these parts. */
function runOf(
	parts: readonly ExportPart[],
	assets: AssetLookup,
	options: { textAsSvg?: boolean },
): SnapshotRun {
	return {
		type: 'svg',
		groups: parts.map((part) => fileGroup(part, assets, options)),
		fontKeys: fontKeysOf(parts.map((part) => part.node)),
		shadow: parts.some((part) => part.shadow),
	}
}

/**
 * Reads everything the file of the format needs from the drawn parts, synchronously, or `null`
 * when there is nothing to export (design D1). The bytes are built later by `buildFromSnapshot`.
 */
export function snapshotExport(source: ExportSource, format: ExportFormat): ExportSnapshot | null {
	// A scope that sets its box (a frame) is exported even when it meets no shape: the background
	// and the grid alone (change `export-empty-page`), as an empty slide is.
	const box = source.box ?? (source.parts.length === 0 ? null : exportBox(source.parts))
	if (!box) return null
	const { assets } = source
	const clip = {
		...(source.clip ? { clip: source.clip } : {}),
		...(source.backgroundColor ? { backgroundColor: source.backgroundColor } : {}),
	}
	if (format === 'svg') {
		return {
			box,
			...clip,
			shadowFilter: source.shadowFilter,
			layers: [runOf(source.parts, assets, {})],
		}
	}
	// The same drawing as layers in paint order (design D4 of `export`): a run of shapes is the SVG
	// file it would be, with its texts as SVG text so that the canvas stays readable, and a picture
	// is drawn from its blob URL between two runs. The background and the grid are in the first
	// layer.
	const layers: SnapshotLayer[] = []
	let run: ExportPart[] = []
	const flush = () => {
		if (run.length === 0 && layers.length > 0) return
		layers.push(runOf(run, assets, { textAsSvg: true }))
		run = []
	}
	for (const part of source.parts) {
		const asset = part.node.getAttribute('data-asset')
		const url =
			asset !== null && part.node.querySelector('image[data-part="picture"]')
				? source.pictureUrl(asset)
				: undefined
		if (url === undefined) {
			run.push(part)
			continue
		}
		flush()
		// The picture is drawn from its blob URL in the frame of its shape, turned about its
		// origin by the angle of the shape, as the board draws it (change `png-turned-image`). A
		// card holds a banner under its picture (`unfix-cards`): the picture fills the top of its
		// frame, and the rest of the group, the banner, is drawn as SVG in the run that follows,
		// turned with its group, so the PNG shows the strip as the SVG file does.
		const picture = part.node.querySelector('image[data-part="picture"]')
		const rect = {
			...part.origin,
			w: Number(picture?.getAttribute('width')),
			h: Number(picture?.getAttribute('height')),
		}
		layers.push({ type: 'picture', url, rect, angle: part.angle, shadow: part.shadow })
		const rest = part.node.cloneNode(true) as SVGGElement
		rest.querySelector('image[data-part="picture"]')?.remove()
		if (rest.querySelector('[data-part="card-banner"]')) run.push({ ...part, node: rest })
	}
	flush()
	return { box, ...clip, shadowFilter: source.shadowFilter, layers }
}

/** The SVG file of a run as text. */
async function svgOfRun(
	run: SnapshotRun,
	box: Rect,
	shadowFilter: SVGElement | undefined,
	choices: Pick<Choices, 'background' | 'grid'>,
	clip?: Rect,
	backgroundColor?: string,
): Promise<string> {
	const families = familiesUsed(run.fontKeys)
	const css = [await fontFaceCss(families), richTextCss(pageRules())]
		.filter((c) => c !== '')
		.join('\n')
	return assembleSvg({
		box,
		background: choices.background,
		grid: choices.grid,
		css,
		defs: defsMarkup(shadowFilter, run.shadow),
		body: run.groups.map(groupMarkup).join(''),
		...(clip ? { clip } : {}),
		...(backgroundColor ? { backgroundColor } : {}),
	})
}

/** The bytes of the file the choices ask for, from a snapshot: an SVG, or the PNG of its layers. */
export async function buildFromSnapshot(
	snapshot: ExportSnapshot,
	choices: Choices,
): Promise<Uint8Array> {
	const { box, shadowFilter } = snapshot
	if (choices.format === 'svg') {
		const run = snapshot.layers[0] as SnapshotRun
		return new TextEncoder().encode(
			DECLARATION +
				(await svgOfRun(run, box, shadowFilter, choices, snapshot.clip, snapshot.backgroundColor)),
		)
	}
	const size = pixelSize(box, choices.scale)
	if (checkSize(size) === 'tooLarge') throw new TooLargeError()
	return rasterize(await pngLayers(snapshot, choices), box, size)
}

/**
 * The layers of the PNG of a snapshot, in paint order (design D4 of `export`): each run as the SVG
 * file it would be, the background and the grid the choices ask for in the first one only, and the
 * pictures between them. The preview of a board draws the same layers (change `board-thumbnails`).
 */
export async function pngLayers(
	snapshot: ExportSnapshot,
	choices: Pick<Choices, 'background' | 'grid'>,
): Promise<Layer[]> {
	const { box, shadowFilter } = snapshot
	const layers: Layer[] = []
	for (const layer of snapshot.layers) {
		if (layer.type === 'picture') {
			layers.push(layer)
			continue
		}
		const first = layers.length === 0
		const drawn = first ? choices : { background: false, grid: false }
		layers.push({
			type: 'svg',
			svg:
				DECLARATION +
				(await svgOfRun(layer, box, shadowFilter, drawn, snapshot.clip, snapshot.backgroundColor)),
		})
	}
	return layers
}
