/**
 * The HTML converter of a paste (paste-markdown, design D3; spec `clipboard`, "A pasted HTML
 * keeps the formatting the text format can hold"): the HTML of the clipboard is read into an
 * inert document (`DOMParser`: no browsing context, so no script runs, no handler is called and
 * nothing is fetched), its nodes are walked, and only what the text format of the core can hold
 * is kept. The HTML is never written back anywhere: no `innerHTML`, no CSSOM, no live document.
 * Pure; types only from `apps/editor/src/core-pkg`.
 */
import type { Block, Paragraph, RichText, Run } from '../../core-pkg/board'

/** The list an item belongs to: bulleted, or numbered with the number of its next item. */
type List = { ordered: false } | { ordered: true; next: number }

/** What an element gives the text inside it. */
interface State {
	bold: boolean
	italic: boolean
	underline: boolean
	strike: boolean
	link: string | undefined
	/** The white space is kept (a `pre`, or a `white-space: pre` style). */
	pre: boolean
	/** Inside a heading or a header row of a table: the whole text is bold, whatever its style. */
	strong: boolean
	/** The block of a paragraph that starts here. */
	block: Block
	list: List | undefined
}

const PLAIN: State = {
	bold: false,
	italic: false,
	underline: false,
	strike: false,
	link: undefined,
	pre: false,
	strong: false,
	block: 'plain',
	list: undefined,
}

/** The elements that start and end a paragraph. */
const BLOCKS = new Set([
	'p',
	'div',
	'h1',
	'h2',
	'h3',
	'h4',
	'h5',
	'h6',
	'li',
	'tr',
	'blockquote',
	'pre',
	'section',
	'article',
	'header',
	'footer',
	'nav',
	'aside',
	'main',
	'figure',
	'figcaption',
	'dl',
	'dt',
	'dd',
	'address',
	'hr',
	'ul',
	'ol',
	'table',
	'thead',
	'tbody',
	'tfoot',
])

/** The elements whose content is dropped whole. */
const DROPPED = new Set([
	'script',
	'style',
	'template',
	'noscript',
	'head',
	'title',
	'iframe',
	'object',
	'embed',
	'svg',
	'math',
	'canvas',
	'audio',
	'video',
	'img',
	'picture',
	'input',
	'select',
	'textarea',
])

/** The bullet glyph Word writes before the text of a list paragraph, with the spaces after it. */
const WORD_BULLET = /^[·•o§▪\-–] +/

const SCHEMES = ['http://', 'https://', 'mailto:']

/** The address of a link when its scheme is accepted, else nothing. */
function linkOf(href: string | null): string | undefined {
	const address = href?.trim() ?? ''
	const lower = address.toLowerCase()
	if (!SCHEMES.some((s) => lower.startsWith(s))) return undefined
	if (/[\s\p{Cc}]/u.test(address)) return undefined
	return address
}

/** The declarations of a `style` attribute, read by hand (no CSSOM): property → value. */
function styleOf(el: Element): Map<string, string> {
	const out = new Map<string, string>()
	for (const declaration of (el.getAttribute('style') ?? '').split(';')) {
		const colon = declaration.indexOf(':')
		if (colon < 0) continue
		const property = declaration.slice(0, colon).trim().toLowerCase()
		const value = declaration
			.slice(colon + 1)
			.replace(/!\s*important/i, '')
			.trim()
			.toLowerCase()
		if (property !== '') out.set(property, value)
	}
	return out
}

/** Whether a `font-weight` value is bold, or nothing for a value that says nothing. */
function weight(value: string): boolean | undefined {
	if (value === 'bold' || value === 'bolder') return true
	if (value === 'normal' || value === 'lighter') return false
	const n = Number(value)
	return Number.isFinite(n) && value !== '' ? n >= 600 : undefined
}

/** The state inside an element: its tag sets its mark, its own style decides over both. */
function enter(el: Element, outer: State): State {
	const tag = el.nodeName.toLowerCase()
	const style = styleOf(el)
	const state = { ...outer }
	if (tag === 'b' || tag === 'strong') state.bold = true
	if (tag === 'i' || tag === 'em') state.italic = true
	let ownUnderline = tag === 'u'
	let ownStrike = tag === 's' || tag === 'del' || tag === 'strike'
	if (tag === 'a') state.link = linkOf(el.getAttribute('href'))
	const fontWeight = style.get('font-weight')
	const bold = fontWeight === undefined ? undefined : weight(fontWeight)
	if (bold !== undefined) state.bold = bold
	const fontStyle = style.get('font-style')
	if (fontStyle === 'italic' || fontStyle?.startsWith('oblique')) state.italic = true
	else if (fontStyle === 'normal') state.italic = false
	const decoration = style.get('text-decoration-line') ?? style.get('text-decoration')
	if (decoration !== undefined) {
		ownUnderline = decoration.includes('underline')
		ownStrike = decoration.includes('line-through')
	}
	state.underline ||= ownUnderline
	state.strike ||= ownStrike
	const whiteSpace = style.get('white-space')
	if (tag === 'pre') state.pre = true
	if (whiteSpace !== undefined)
		state.pre = whiteSpace.startsWith('pre') || whiteSpace === 'break-spaces'
	if (/^h[1-6]$/.test(tag)) state.strong = true
	if (tag === 'ul') state.list = { ordered: false }
	if (tag === 'ol') {
		const start = (el.getAttribute('start') ?? '').trim()
		state.list = { ordered: true, next: /^-?\d+$/.test(start) ? Number(start) : 1 }
	}
	if (tag === 'li') state.block = outer.list?.ordered === false ? 'bullet' : 'plain'
	return state
}

const sameMarks = (a: Run, b: Run): boolean =>
	a.bold === b.bold &&
	a.italic === b.italic &&
	a.underline === b.underline &&
	a.strike === b.strike &&
	a.link === b.link

/** The paragraphs as the walk makes them. */
class Builder {
	readonly paragraphs: Paragraph[] = []
	private runs: Run[] | undefined
	private block: Block = 'plain'
	private pre = false
	/** The number of an item of a numbered list, written first in its paragraph. */
	private prefix: string | undefined

	private get last(): string {
		const run = this.runs?.[this.runs.length - 1]
		return run?.text[run.text.length - 1] ?? ''
	}

	/** The number the next paragraph starts with, until a boundary drops it. */
	number(prefix: string): void {
		this.prefix = prefix
	}

	text(raw: string, state: State): void {
		if (state.pre) {
			const lines = raw.replace(/\r\n?/g, '\n').split('\n')
			lines.forEach((piece, i) => {
				if (i > 0) this.br()
				this.add(piece, state, true)
			})
			return
		}
		let text = raw.replace(/[ \t\n\r\f]+/g, ' ')
		if ((this.runs === undefined || this.last === ' ' || this.last === '') && !this.pre)
			text = text.replace(/^ /, '')
		this.add(text, state, false)
	}

	private add(text: string, state: State, pre: boolean): void {
		if (text === '') return
		if (this.runs === undefined) {
			this.runs = []
			this.block = state.block
			if (this.prefix !== undefined) this.runs.push(plainRun(this.prefix))
			this.prefix = undefined
		}
		this.pre ||= pre
		const run: Run = {
			text,
			bold: state.bold || state.strong,
			italic: state.italic,
			underline: state.underline && state.link === undefined,
			strike: state.strike,
		}
		if (state.link !== undefined) run.link = state.link
		append(this.runs, run)
	}

	/**
	 * Ends the paragraph being made, if any; one that holds no text gives nothing. A paragraph
	 * that Word writes as a list item loses its bullet glyph and becomes a bullet.
	 */
	boundary(word = false): void {
		const block = this.block
		const runs = this.finish()
		if (runs === undefined || runs.length === 0) return
		if (word && dropLeading(runs, WORD_BULLET)) this.push(runs, 'bullet')
		else this.push(runs, block)
	}

	/** A line break: ends the paragraph being made, or gives an empty one when none is made. */
	br(): void {
		const block = this.block
		this.push(this.finish() ?? [], block)
	}

	/** A paragraph made elsewhere (a row of a table). */
	paragraph(runs: Run[]): void {
		this.boundary()
		this.push(runs, 'plain')
	}

	private finish(): Run[] | undefined {
		const runs = this.runs
		const pre = this.pre
		this.runs = undefined
		this.pre = false
		this.block = 'plain'
		this.prefix = undefined
		if (runs === undefined) return undefined
		const end = runs[runs.length - 1]
		if (!pre && end !== undefined) end.text = end.text.replace(/ $/, '')
		for (const run of runs) run.text = run.text.replace(/\u00a0/g, ' ')
		return runs.filter((r) => r.text !== '')
	}

	private push(runs: Run[], block: Block): void {
		this.paragraphs.push({ align: 'left', block, runs })
	}

	result(): RichText {
		this.boundary()
		const paragraphs = [...this.paragraphs]
		while (paragraphs[0]?.runs.length === 0) paragraphs.shift()
		while (paragraphs[paragraphs.length - 1]?.runs.length === 0) paragraphs.pop()
		return { paragraphs }
	}
}

const plainRun = (text: string, bold = false): Run => ({
	text,
	bold,
	italic: false,
	underline: false,
	strike: false,
})

/** Adds a run, merged with the last one when they have the same marks. */
function append(runs: Run[], run: Run): void {
	const previous = runs[runs.length - 1]
	if (previous !== undefined && sameMarks(previous, run)) previous.text += run.text
	else runs.push(run)
}

/** Takes off the start of the runs what `pattern` matches in their joined text. */
function dropLeading(runs: Run[], pattern: RegExp): boolean {
	const match = pattern.exec(runs.map((r) => r.text).join(''))
	if (match === null) return false
	let left = match[0].length
	while (left > 0 && runs.length > 0) {
		const first = runs[0] as Run
		const taken = Math.min(left, first.text.length)
		first.text = first.text.slice(taken)
		left -= taken
		if (first.text === '') runs.shift()
	}
	return true
}

/** The rows of a table, in order, each with whether it is a header row. */
function rowsOf(table: Element): { row: Element; header: boolean }[] {
	const rows: { row: Element; header: boolean }[] = []
	for (const child of Array.from(table.children)) {
		const tag = child.nodeName.toLowerCase()
		if (tag === 'tr') rows.push({ row: child, header: false })
		else if (tag === 'thead' || tag === 'tbody' || tag === 'tfoot')
			for (const tr of Array.from(child.children))
				if (tr.nodeName.toLowerCase() === 'tr') rows.push({ row: tr, header: tag === 'thead' })
	}
	const first = rows[0]
	if (first !== undefined && !first.header) {
		const cells = Array.from(first.row.children)
		first.header = cells.length > 0 && cells.every((c) => c.nodeName.toLowerCase() === 'th')
	}
	return rows
}

/** A table flattened: one paragraph per row, the cells that hold text joined by an em dash. */
function table(el: Element, state: State, out: Builder): void {
	const inner = enter(el, state)
	for (const { row, header } of rowsOf(el)) {
		const rowState = {
			...enter(row, inner),
			strong: inner.strong || header,
			block: 'plain' as const,
		}
		const runs: Run[] = []
		for (const cell of Array.from(row.children)) {
			const tag = cell.nodeName.toLowerCase()
			if (tag !== 'td' && tag !== 'th') continue
			const builder = new Builder()
			walk(cell, { ...enter(cell, rowState), list: undefined }, builder)
			const cellRuns: Run[] = []
			for (const paragraph of builder.result().paragraphs) {
				if (paragraph.runs.length === 0) continue
				if (cellRuns.length > 0) append(cellRuns, plainRun(' ', header))
				for (const run of paragraph.runs) append(cellRuns, { ...run })
			}
			if (cellRuns.every((r) => r.text.trim() === '')) continue
			if (runs.length > 0) append(runs, plainRun(' — ', header))
			for (const run of cellRuns) append(runs, run)
		}
		if (runs.length > 0) out.paragraph(runs)
	}
}

function walk(node: Node, state: State, out: Builder): void {
	for (const child of Array.from(node.childNodes)) {
		if (child.nodeType === 3) {
			out.text(child.nodeValue ?? '', state)
			continue
		}
		if (child.nodeType !== 1) continue
		const el = child as Element
		const tag = el.nodeName.toLowerCase()
		if (DROPPED.has(tag)) continue
		if (tag === 'br') {
			out.br()
			continue
		}
		if (tag === 'table') {
			out.boundary()
			table(el, state, out)
			continue
		}
		const inner = enter(el, state)
		const block = BLOCKS.has(tag)
		if (block) out.boundary()
		if (tag === 'li' && state.list?.ordered) out.number(`${state.list.next++}. `)
		walk(el, inner, out)
		if (block) out.boundary(styleOf(el).has('mso-list'))
	}
}

/**
 * True when every character of the text of the HTML lies inside a `pre`, a `code`, or a block
 * whose style keeps the white space, as a code editor writes it (a `white-space` style on an
 * inline element, as Google Docs writes on every span, does not make code).
 */
function isCode(body: Element): boolean {
	let all = 0
	let code = 0
	const visit = (node: Node, inCode: boolean): void => {
		for (const child of Array.from(node.childNodes)) {
			if (child.nodeType === 3) {
				const n = (child.nodeValue ?? '').replace(/\s/g, '').length
				all += n
				if (inCode) code += n
				continue
			}
			if (child.nodeType !== 1) continue
			const el = child as Element
			const tag = el.nodeName.toLowerCase()
			if (DROPPED.has(tag)) continue
			const whiteSpace = styleOf(el).get('white-space') ?? ''
			visit(
				el,
				inCode ||
					tag === 'pre' ||
					tag === 'code' ||
					(BLOCKS.has(tag) && whiteSpace.startsWith('pre')),
			)
		}
	}
	visit(body, false)
	return all > 0 && code === all
}

const parseInert = (html: string): Document => new DOMParser().parseFromString(html, 'text/html')

/** The structure an HTML gives, and whether the HTML is a copy of code. It never fails. */
export function htmlToRichText(
	html: string,
	parse: (html: string) => Document = parseInert,
): { text: RichText; code: boolean } {
	try {
		const doc = parse(html)
		const out = new Builder()
		if (doc.body) walk(doc.body, PLAIN, out)
		return { text: out.result(), code: doc.body ? isCode(doc.body) : false }
	} catch {
		return { text: { paragraphs: [] }, code: false }
	}
}
