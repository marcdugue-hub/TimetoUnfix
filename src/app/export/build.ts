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
	shadowFilter: SVGElement | undefined
	assets: AssetLookup
	/** The blob URL of the picture of an asset, which a PNG draws pictures from (design D4). */
	pictureUrl: (assetId: string) => string | undefined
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

/** The SVG file as text. */
export async function buildSvg(
	source: ExportSource,
	choices: Choices,
	options: { textAsSvg?: boolean; box?: Rect } = {},
): Promise<string> {
	const box = options.box ?? exportBox(source.parts)
	if (!box) throw new Error('There is nothing to export')
	const groups = source.parts.map((part) => fileGroup(part, source.assets, options))
	const families = familiesUsed(fontKeysOf(source.parts.map((part) => part.node)))
	const css = [await fontFaceCss(families), richTextCss(pageRules())]
		.filter((c) => c !== '')
		.join('\n')
	return assembleSvg({
		box,
		background: choices.background,
		grid: choices.grid,
		css,
		defs: defsMarkup(
			source.shadowFilter,
			source.parts.some((part) => part.shadow),
		),
		body: groups.map(groupMarkup).join(''),
	})
}

/** The bytes of the file the choices ask for: an SVG, or the PNG rasterized from the same SVG. */
export async function buildExport(source: ExportSource, choices: Choices): Promise<Uint8Array> {
	if (choices.format === 'svg') {
		return new TextEncoder().encode(DECLARATION + (await buildSvg(source, choices)))
	}
	const box = exportBox(source.parts) as Rect
	const size = pixelSize(box, choices.scale)
	if (checkSize(size) === 'tooLarge') throw new TooLargeError()
	// The same drawing as layers in paint order (design D4): a run of shapes is the SVG file it
	// would be, with its texts as SVG text so that the canvas stays readable, and a picture is
	// drawn from its blob URL between two runs. The background and the grid are in the first layer.
	const layers: Layer[] = []
	let run: ExportPart[] = []
	const flush = async () => {
		if (run.length === 0 && layers.length > 0) return
		const first = layers.length === 0
		const layer = first ? choices : { ...choices, background: false, grid: false }
		const svg = await buildSvg({ ...source, parts: run }, layer, { textAsSvg: true, box })
		layers.push({ type: 'svg', svg: DECLARATION + svg })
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
		await flush()
		// A card holds a banner under its picture (`unfix-cards`): the picture is drawn from its
		// blob URL in the top of the box, and the rest of the group, the banner, is drawn as SVG
		// in the run that follows, so the PNG shows the strip as the SVG file does.
		const rest = part.node.cloneNode(true) as SVGGElement
		rest.querySelector('image[data-part="picture"]')?.remove()
		const banner = rest.querySelector('[data-part="card-banner"]')
		if (banner) {
			const pictureHeight = Number(
				part.node.querySelector('image[data-part="picture"]')?.getAttribute('height'),
			)
			const stripHeight = Number(banner.getAttribute('height'))
			const share = pictureHeight / (pictureHeight + stripHeight)
			layers.push({ type: 'picture', url, rect: { ...part.rect, h: part.rect.h * share } })
			run.push({ ...part, node: rest })
		} else {
			layers.push({ type: 'picture', url, rect: part.rect })
		}
	}
	await flush()
	return rasterize(layers, box, size)
}
