import type { ExportPart } from '../board/scene'
import { dataUri, type PageRule } from './svg'
import { svgTextOf } from './text'

/**
 * The rewriting of the shape groups the board draws into the groups of the file (spec `export`,
 * design D1). The export never draws a shape: it copies the group of the board and takes out what
 * only serves the page. Everything here works on a copy.
 */

/** The bytes and the media type of an asset, or nothing when the session holds none. */
export type AssetLookup = (id: string) => { bytes: Uint8Array; mime: string } | undefined

/** Takes a `pointer-events` out of the attribute and out of the inline style. */
function stripPointerEvents(element: Element): void {
	element.removeAttribute('pointer-events')
	if (element instanceof HTMLElement || element instanceof SVGElement) {
		element.style.removeProperty('pointer-events')
		if (element.getAttribute('style')?.trim() === '') element.removeAttribute('style')
	}
}

let inert: XMLDocument | undefined

/** A document with no browsing context, which loads nothing, made once. */
function inertDocument(): XMLDocument {
	inert ??= document.implementation.createDocument('http://www.w3.org/2000/svg', 'svg')
	return inert
}

/**
 * A copy of a group of the board, ready to be written: the attributes of the page are gone
 * (`data-testid`, `pointer-events`), the picture of an image is a `data:` address, and a link of a
 * text keeps its text and loses its address (the file holds no reference to the outside). The
 * `data-*` that say what a part is are kept.
 */
export function fileGroup(
	part: ExportPart,
	assets: AssetLookup,
	options: { textAsSvg?: boolean } = {},
): SVGGElement {
	// The copy lives in a document of its own, with no window: a picture given a `data:` address
	// there is never loaded by the page, whose policy allows no `data:` image (change
	// `presentation-pdf`: the SVG of a PDF of an image reported a violation).
	const group = inertDocument().importNode(part.node, true) as SVGGElement
	// The PNG path replaces each text `foreignObject` by SVG text read from the live layout (see
	// `text.ts`): the order of the two lists is the order of the group.
	if (options.textAsSvg) {
		const live = [...part.node.querySelectorAll('foreignObject[data-part="label"]')]
		const copies = [...group.querySelectorAll('foreignObject[data-part="label"]')]
		copies.forEach((copy, index) => {
			const replacement = live[index] ? svgTextOf(live[index]) : null
			if (replacement) copy.replaceWith(replacement)
			else copy.remove()
		})
	}
	for (const element of [group, ...group.querySelectorAll('*')]) {
		element.removeAttribute('data-testid')
		stripPointerEvents(element)
	}
	for (const link of group.querySelectorAll('a')) {
		link.removeAttribute('href')
		link.removeAttribute('target')
		link.removeAttribute('rel')
	}
	const asset = group.getAttribute('data-asset')
	for (const picture of group.querySelectorAll('image')) {
		const found = asset === null ? undefined : assets(asset)
		picture.removeAttribute('data-state')
		if (found) picture.setAttribute('href', dataUri(found.mime, found.bytes))
		else picture.remove()
	}
	return group
}

/** One group as markup: the redundant namespace of the group is left out, the XHTML one is kept. */
export function groupMarkup(group: SVGGElement): string {
	return new XMLSerializer()
		.serializeToString(group)
		.replace(/^<g xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, '<g')
}

/** The shared resources the groups refer to: today the shadow filter, when a group casts one. */
export function defsMarkup(filter: SVGElement | undefined, used: boolean): string {
	if (!filter || !used) return ''
	return new XMLSerializer()
		.serializeToString(filter)
		.replace(/^<filter xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, '<filter')
		.replace(/ data-testid="[^"]*"/, '')
}

/** The data-font keys of the texts of the groups. */
export function fontKeysOf(groups: readonly Element[]): string[] {
	const keys: string[] = []
	for (const group of groups) {
		for (const text of group.querySelectorAll('.rich-text[data-font]')) {
			const key = text.getAttribute('data-font')
			if (key) keys.push(key)
		}
	}
	return keys
}

/** The rules of the style sheets of the page, as `PageRule`s, from the ones it can read. */
export function pageRules(sheets: StyleSheetList = document.styleSheets): PageRule[] {
	const rules: PageRule[] = []
	const walk = (list: CSSRuleList) => {
		for (const rule of list) {
			if (rule instanceof CSSStyleRule)
				rules.push({ selector: rule.selectorText, text: rule.cssText })
			else if ('cssRules' in rule && rule.cssRules instanceof CSSRuleList) walk(rule.cssRules)
		}
	}
	for (const sheet of sheets) {
		try {
			walk(sheet.cssRules)
		} catch {
			// A sheet of another origin cannot be read: it holds none of ours.
		}
	}
	return rules
}
