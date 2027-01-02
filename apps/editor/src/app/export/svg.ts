import { gridDotColor } from '../board/grid-color'
import type { Rect } from './box'

/**
 * The pure pieces of the SVG file (spec `export`, design D1 and D3): the assembly of the root, the
 * background and the grid around the drawing, the embedding of bytes and fonts, the rules of the
 * text and a scan for what the file must not hold. Nothing here reads the page: the shape groups
 * are rewritten by `shapes.ts`, which does.
 */

/** The color of the board (V1 in `docs/business_needs/unfix/02-lire-le-schema.md`). */
export const BOARD_COLOR = '#f2f2f2'
/** The grid of the board: a dot every 20 document units, a disc of 1.2 units (spec `grid-snap`). */
export const GRID_DOT_SPACING = 20
const GRID_DOT_RADIUS = 1.2
export const GRID_PATTERN_ID = 'export-grid'

export const SVG_NS = 'http://www.w3.org/2000/svg'

/** The id of the clip of a Frame export (spec `export`, change `frames`, design D12). */
export const CLIP_ID = 'ttufx-frame-clip'

/** A number as the file writes it: at most three decimals, no `-0`, no exponent. */
export function numberText(value: number): string {
	const rounded = Math.round(value * 1000) / 1000
	return String(rounded === 0 ? 0 : rounded)
}

export interface SvgInput {
	/** The box of the export: the view box. */
	box: Rect
	background: boolean
	/** The background color of the page of the export (change `page-background`); the board grey
	 * when absent. */
	backgroundColor?: string
	grid: boolean
	/** The text of the one `<style>` (font faces and rules of the text), or empty for none. */
	css: string
	/** Markup of the shared resources of the shapes (the shadow filter), or empty. */
	defs: string
	/** The shape groups, in paint order. */
	body: string
	/** The rectangle the shapes are clipped to: the frame of a Frame export (design D12). */
	clip?: Rect
}

/**
 * The file: the root with its view box, the style and the defs, the background rectangle, the grid
 * rectangle and then the shapes. Both the background and the grid are under every shape.
 */
export function assembleSvg(input: SvgInput): string {
	const { box } = input
	const [x, y, w, h] = [box.x, box.y, box.w, box.h].map(numberText)
	const frame = `x="${x}" y="${y}" width="${w}" height="${h}"`
	const style = input.css === '' ? '' : `<style>${input.css}</style>`
	const color = input.backgroundColor ?? BOARD_COLOR
	const half = GRID_DOT_SPACING / 2
	const pattern = input.grid
		? `<pattern id="${GRID_PATTERN_ID}" x="${-half}" y="${-half}" width="${GRID_DOT_SPACING}" height="${GRID_DOT_SPACING}" patternUnits="userSpaceOnUse"><circle cx="${half}" cy="${half}" r="${GRID_DOT_RADIUS}" fill="${gridDotColor(color)}"/></pattern>`
		: ''
	// A Frame export clips the shapes at the edge of the frame, with a clip defined in the file.
	const clip = input.clip
		? `<clipPath id="${CLIP_ID}"><rect x="${numberText(input.clip.x)}" y="${numberText(input.clip.y)}" width="${numberText(input.clip.w)}" height="${numberText(input.clip.h)}"/></clipPath>`
		: ''
	const defs =
		input.defs === '' && pattern === '' && clip === ''
			? ''
			: `<defs>${input.defs}${pattern}${clip}</defs>`
	const body = input.clip ? `<g clip-path="url(#${CLIP_ID})">${input.body}</g>` : input.body
	const background = input.background
		? `<rect data-part="export-background" ${frame} fill="${color}"/>`
		: ''
	const dots = input.grid
		? `<rect data-part="export-grid" ${frame} fill="url(#${GRID_PATTERN_ID})"/>`
		: ''
	return `<svg xmlns="${SVG_NS}" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}">${style}${defs}${background}${dots}${body}</svg>`
}

/** Bytes as a base64 `data:` address of a media type. Chunked: a font is hundreds of kilobytes. */
export function dataUri(mime: string, bytes: Uint8Array): string {
	let binary = ''
	const chunk = 0x8000
	for (let i = 0; i < bytes.length; i += chunk) {
		binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
	}
	return `data:${mime};base64,${btoa(binary)}`
}

export interface FontFace {
	family: string
	weight: number
	style: 'normal' | 'italic'
	bytes: Uint8Array
}

/** One embedded `@font-face` rule: the face with its weight and style, from a `data:` source. */
export function fontFaceRule(face: FontFace): string {
	return `@font-face { font-family: "${face.family}"; font-style: ${face.style}; font-weight: ${face.weight}; src: url(${dataUri('font/woff2', face.bytes)}) format("woff2"); }`
}

/** A rule of a style sheet of the page, as `CSSStyleRule` gives it. */
export interface PageRule {
	selector: string
	text: string
}

/**
 * The rules the drawn text needs (design D3): those of `.rich-text` and its content, and none of
 * the editor (`ProseMirror`) or of the page.
 */
export function richTextCss(rules: readonly PageRule[]): string {
	return rules
		.filter((rule) => /^\.rich-text(?![\w-])/.test(rule.selector.trim()))
		.filter((rule) => !rule.selector.includes('ProseMirror'))
		.map((rule) => rule.text)
		.join('\n')
}

/**
 * What a file must not hold (spec `export`, "The SVG file is self-contained"): a script, an event
 * handler, an `@import`, and any address that is not an element of the same file or a `data:`
 * address. Returns what it found, empty for a clean file. The XML namespaces are not addresses.
 */
export function scanSvg(svg: string): string[] {
	const found: string[] = []
	if (/<script[\s>]/i.test(svg)) found.push('script')
	for (const match of svg.matchAll(/\s(on[a-z]+)\s*=/gi)) found.push(match[1] as string)
	if (/@import/i.test(svg)) found.push('@import')
	const withoutNamespaces = svg.replace(/\sxmlns(:\w+)?\s*=\s*"[^"]*"/g, '')
	for (const match of withoutNamespaces.matchAll(/\s(?:xlink:)?href\s*=\s*"([^"]*)"/g)) {
		const address = match[1] as string
		if (!address.startsWith('#') && !address.startsWith('data:')) found.push(address)
	}
	for (const match of withoutNamespaces.matchAll(/url\(\s*['"]?([^)'"]*)['"]?\s*\)/g)) {
		const address = match[1] as string
		if (!address.startsWith('#') && !address.startsWith('data:')) found.push(address)
	}
	for (const match of withoutNamespaces.matchAll(/(?:https?|file):\/\/[^\s"'<>)]+/g)) {
		if (!found.includes(match[0])) found.push(match[0])
	}
	return found
}
