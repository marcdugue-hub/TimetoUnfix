import { inflateSync, unzlibSync } from 'fflate'

/**
 * A small reader of the PDF files the shell writes (change `presentation-pdf`, design D10), built on
 * `fflate` so that the tests need no PDF library. It reads what Chromium's PDF writer (Skia) puts in
 * a file: the objects, their `FlateDecode` streams, the page tree in order with the `MediaBox` of
 * each page (inherited from the tree), the text of each page decoded through the `ToUnicode` map of
 * its fonts (form XObjects included), the fill colours set by `rg`, and the `BaseFont` names. It is
 * not a general PDF parser: it reads the files of the tests.
 */

export interface PdfPageFacts {
	/** In points. */
	width: number
	height: number
	/** Every text the page shows, in the order it draws them. */
	text: string
	/** The fill colours set by `rg`, in the order the page sets them, each channel in [0, 1]. */
	fills: [number, number, number][]
}

export interface PdfFacts {
	/** The first bytes of the file (`%PDF-1.4`, …). */
	header: string
	/** The file ends with `%%EOF`, followed at most by an end of line. */
	endsWithEof: boolean
	pages: PdfPageFacts[]
	/** The `BaseFont` names of every font object of the file. */
	fonts: string[]
}

type Value = number | string | boolean | null | Ref | Name | Value[] | Dict | HexString | LitString
interface Ref {
	ref: number
}
interface Name {
	name: string
}
interface HexString {
	hex: string
}
interface LitString {
	lit: number[]
}
interface Dict {
	dict: Map<string, Value>
}

interface PdfObject {
	value: Value
	stream?: Uint8Array
}

const latin1 = (bytes: Uint8Array, start = 0, end = bytes.length): string => {
	let out = ''
	for (let i = start; i < end; i += 1) out += String.fromCharCode(bytes[i] ?? 0)
	return out
}

const isWhite = (c: string) =>
	c === ' ' || c === '\n' || c === '\r' || c === '\t' || c === '\f' || c === '\0'
const isDelim = (c: string) => '()<>[]{}/%'.includes(c)

/** A tokenizer of PDF syntax over a latin-1 text, from a position. */
class Lexer {
	constructor(
		readonly text: string,
		public at = 0,
	) {}

	skip(): void {
		for (;;) {
			const c = this.text[this.at]
			if (c === undefined) return
			if (isWhite(c)) this.at += 1
			else if (c === '%') {
				while (
					this.at < this.text.length &&
					this.text[this.at] !== '\n' &&
					this.text[this.at] !== '\r'
				)
					this.at += 1
			} else return
		}
	}

	/** The next raw token: a delimiter or a run of regular characters. */
	word(): string {
		this.skip()
		const start = this.at
		const c = this.text[this.at]
		if (c === undefined) return ''
		if (c === '<' && this.text[this.at + 1] === '<') {
			this.at += 2
			return '<<'
		}
		if (c === '>' && this.text[this.at + 1] === '>') {
			this.at += 2
			return '>>'
		}
		if (isDelim(c)) {
			this.at += 1
			return c
		}
		while (this.at < this.text.length) {
			const d = this.text[this.at] ?? ''
			if (isWhite(d) || isDelim(d)) break
			this.at += 1
		}
		return this.text.slice(start, this.at)
	}

	peek(): string {
		const at = this.at
		const w = this.word()
		this.at = at
		return w
	}

	/** One value; an operator of a content stream comes back as `{ op }` through `operand`. */
	value(): Value {
		const w = this.word()
		if (w === '<<') {
			const dict = new Map<string, Value>()
			for (;;) {
				const next = this.peek()
				if (next === '>>' || next === '') {
					this.word()
					return { dict }
				}
				const key = this.value()
				if (typeof key !== 'object' || key === null || !('name' in key)) continue
				dict.set(key.name, this.value())
			}
		}
		if (w === '[') {
			const list: Value[] = []
			for (;;) {
				const next = this.peek()
				if (next === ']' || next === '') {
					this.word()
					return list
				}
				list.push(this.value())
			}
		}
		if (w === '/') {
			const start = this.at
			while (this.at < this.text.length) {
				const d = this.text[this.at] ?? ''
				if (isWhite(d) || isDelim(d)) break
				this.at += 1
			}
			return {
				name: this.text
					.slice(start, this.at)
					.replace(/#([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(Number.parseInt(h, 16))),
			}
		}
		if (w === '<') {
			const end = this.text.indexOf('>', this.at)
			const hex = this.text.slice(this.at, end).replace(/\s+/g, '')
			this.at = end + 1
			return { hex }
		}
		if (w === '(') return { lit: this.literal() }
		if (w === 'true') return true
		if (w === 'false') return false
		if (w === 'null') return null
		if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)) {
			// `N G R` is a reference.
			const save = this.at
			const g = this.word()
			if (/^\d+$/.test(g) && this.word() === 'R') return { ref: Number(w) }
			this.at = save
			return Number(w)
		}
		return w
	}

	literal(): number[] {
		const out: number[] = []
		let depth = 1
		while (this.at < this.text.length) {
			const c = this.text[this.at] ?? ''
			this.at += 1
			if (c === '\\') {
				const e = this.text[this.at] ?? ''
				this.at += 1
				const map: Record<string, number> = { n: 10, r: 13, t: 9, b: 8, f: 12 }
				if (e in map) out.push(map[e] ?? 0)
				else if (/[0-7]/.test(e)) {
					let oct = e
					while (oct.length < 3 && /[0-7]/.test(this.text[this.at] ?? '')) {
						oct += this.text[this.at]
						this.at += 1
					}
					out.push(Number.parseInt(oct, 8) & 0xff)
				} else if (e === '\r' || e === '\n') {
					if (e === '\r' && this.text[this.at] === '\n') this.at += 1
				} else out.push(e.charCodeAt(0))
			} else if (c === '(') {
				depth += 1
				out.push(40)
			} else if (c === ')') {
				depth -= 1
				if (depth === 0) return out
				out.push(41)
			} else out.push(c.charCodeAt(0))
		}
		return out
	}
}

const dictOf = (v: Value | undefined): Map<string, Value> | undefined =>
	typeof v === 'object' && v !== null && 'dict' in v ? v.dict : undefined
const refOf = (v: Value | undefined): number | undefined =>
	typeof v === 'object' && v !== null && 'ref' in v ? v.ref : undefined
const nameOf = (v: Value | undefined): string | undefined =>
	typeof v === 'object' && v !== null && 'name' in v ? v.name : undefined

function inflate(bytes: Uint8Array): Uint8Array {
	try {
		return unzlibSync(bytes)
	} catch {
		return inflateSync(bytes)
	}
}

/** Reads every `N G obj … endobj` of the file, with its stream decoded. */
function readObjects(bytes: Uint8Array): Map<number, PdfObject> {
	const text = latin1(bytes)
	const objects = new Map<number, PdfObject>()
	const pending: { num: number; at: number }[] = []
	const header = /(\d+)\s+(\d+)\s+obj\b/g
	let m: RegExpExecArray | null = header.exec(text)
	while (m) {
		pending.push({ num: Number(m[1]), at: m.index + m[0].length })
		m = header.exec(text)
	}
	const raw = new Map<number, { value: Value; streamAt?: number }>()
	for (const { num, at } of pending) {
		if (raw.has(num)) continue
		const lexer = new Lexer(text, at)
		const value = lexer.value()
		const save = lexer.at
		if (lexer.word() === 'stream') {
			let s = lexer.at
			if (text[s] === '\r') s += 1
			if (text[s] === '\n') s += 1
			raw.set(num, { value, streamAt: s })
		} else {
			lexer.at = save
			raw.set(num, { value })
		}
	}
	for (const [num, { value, streamAt }] of raw) {
		if (streamAt === undefined) {
			objects.set(num, { value })
			continue
		}
		const dict = dictOf(value)
		let length = dict?.get('Length')
		const lengthRef = refOf(length)
		if (lengthRef !== undefined) length = raw.get(lengthRef)?.value
		const end = typeof length === 'number' ? streamAt + length : text.indexOf('endstream', streamAt)
		let stream: Uint8Array = bytes.slice(streamAt, end)
		const filter = dict?.get('Filter')
		const filters = Array.isArray(filter) ? filter.map(nameOf) : [nameOf(filter)]
		if (filters.includes('FlateDecode')) stream = inflate(stream)
		objects.set(num, { value, stream })
	}
	// Object streams, if a writer uses them: each holds objects of its own.
	for (const [, object] of [...objects]) {
		const dict = dictOf(object.value)
		if (nameOf(dict?.get('Type')) !== 'ObjStm' || !object.stream) continue
		const n = dict?.get('N')
		const first = dict?.get('First')
		if (typeof n !== 'number' || typeof first !== 'number') continue
		const body = latin1(object.stream)
		const index = new Lexer(body.slice(0, first))
		for (let i = 0; i < n; i += 1) {
			const num = Number(index.word())
			const offset = Number(index.word())
			if (!objects.has(num)) objects.set(num, { value: new Lexer(body, first + offset).value() })
		}
	}
	return objects
}

/** A character code → text map from a `ToUnicode` CMap. */
function readCMap(stream: Uint8Array): Map<number, string> {
	const text = latin1(stream)
	const map = new Map<number, string>()
	const utf16 = (hex: string) => {
		let out = ''
		for (let i = 0; i + 4 <= hex.length; i += 4)
			out += String.fromCharCode(Number.parseInt(hex.slice(i, i + 4), 16))
		if (hex.length === 2) out = String.fromCharCode(Number.parseInt(hex, 16))
		return out
	}
	for (const block of text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
		for (const pair of (block[1] ?? '').matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g))
			map.set(Number.parseInt(pair[1] ?? '0', 16), utf16(pair[2] ?? ''))
	}
	for (const block of text.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
		const body = block[1] ?? ''
		for (const range of body.matchAll(
			/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<[0-9a-fA-F]+>|\[[^\]]*\])/g,
		)) {
			const lo = Number.parseInt(range[1] ?? '0', 16)
			const hi = Number.parseInt(range[2] ?? '0', 16)
			const target = range[3] ?? ''
			if (target.startsWith('[')) {
				const items = [...target.matchAll(/<([0-9a-fA-F]+)>/g)]
				items.forEach((item, i) => {
					map.set(lo + i, utf16(item[1] ?? ''))
				})
			} else {
				const hex = target.slice(1, -1)
				const base = Number.parseInt(hex, 16)
				const width = hex.length
				for (let c = lo; c <= hi; c += 1)
					map.set(c, utf16((base + c - lo).toString(16).padStart(width, '0')))
			}
		}
	}
	return map
}

interface Font {
	bytesPerCode: number
	map: Map<number, string>
}

/** Reads a PDF file and answers its facts. */
export function readPdf(input: Uint8Array): PdfFacts {
	const text = latin1(input)
	const header = text.slice(0, 8)
	const endsWithEof = /%%EOF(\r\n|\r|\n)?$/.test(text)
	const objects = readObjects(input)
	const resolve = (v: Value | undefined): Value | undefined => {
		const r = refOf(v)
		return r === undefined ? v : objects.get(r)?.value
	}
	const fonts: string[] = []
	for (const [, o] of objects) {
		const d = dictOf(o.value)
		if (nameOf(d?.get('Type')) === 'Font') {
			const base = nameOf(d?.get('BaseFont'))
			if (base) fonts.push(base)
		}
	}
	// The trailer, or the cross-reference stream, names the catalogue.
	let rootRef: number | undefined
	const trailer = text.lastIndexOf('trailer')
	if (trailer >= 0) rootRef = refOf(dictOf(new Lexer(text, trailer + 7).value())?.get('Root'))
	if (rootRef === undefined) {
		for (const [num, o] of objects)
			if (nameOf(dictOf(o.value)?.get('Type')) === 'Catalog') rootRef = num
	}
	const catalog = dictOf(rootRef === undefined ? undefined : objects.get(rootRef)?.value)
	const fontCache = new Map<number, Font>()
	const fontOf = (v: Value | undefined): Font => {
		const r = refOf(v)
		if (r !== undefined && fontCache.has(r)) return fontCache.get(r) as Font
		const d = dictOf(resolve(v))
		const type0 = nameOf(d?.get('Subtype')) === 'Type0'
		const cmapRef = refOf(d?.get('ToUnicode'))
		const stream = cmapRef === undefined ? undefined : objects.get(cmapRef)?.stream
		const font = { bytesPerCode: type0 ? 2 : 1, map: stream ? readCMap(stream) : new Map() }
		if (r !== undefined) fontCache.set(r, font)
		return font
	}
	const decode = (s: Value, font: Font | undefined): string => {
		let codes: number[] = []
		if (typeof s === 'object' && s !== null && 'hex' in s) {
			const hex = s.hex.length % 2 === 1 ? `${s.hex}0` : s.hex
			for (let i = 0; i < hex.length; i += 2) codes.push(Number.parseInt(hex.slice(i, i + 2), 16))
		} else if (typeof s === 'object' && s !== null && 'lit' in s) codes = s.lit
		else return ''
		const width = font?.bytesPerCode ?? 1
		let out = ''
		for (let i = 0; i + width <= codes.length; i += width) {
			let code = 0
			for (let k = 0; k < width; k += 1) code = code * 256 + (codes[i + k] ?? 0)
			out += font?.map.get(code) ?? String.fromCharCode(code)
		}
		return out
	}
	const runContent = (
		content: Uint8Array,
		resources: Map<string, Value> | undefined,
		page: PdfPageFacts,
		depth: number,
	) => {
		const fontDict = dictOf(resolve(resources?.get('Font')))
		const xobjects = dictOf(resolve(resources?.get('XObject')))
		const lexer = new Lexer(latin1(content))
		const operands: Value[] = []
		let font: Font | undefined
		while (lexer.at < lexer.text.length) {
			lexer.skip()
			if (lexer.at >= lexer.text.length) break
			const before = lexer.at
			const v = lexer.value()
			if (lexer.at === before) lexer.at += 1
			if (typeof v === 'string') {
				const op = v
				if (op === 'Tf') font = fontOf(fontDict?.get(nameOf(operands[0]) ?? ''))
				else if (op === 'Tj' || op === "'" || op === '"') {
					const s = operands[operands.length - 1]
					if (s !== undefined) page.text += decode(s, font)
				} else if (op === 'TJ') {
					const list = operands[0]
					if (Array.isArray(list)) for (const item of list) page.text += decode(item, font)
				} else if (op === 'rg' && operands.length >= 3) {
					const [r, g, b] = operands.slice(-3) as number[]
					page.fills.push([r ?? 0, g ?? 0, b ?? 0])
				} else if (op === 'Do' && depth < 16) {
					const target = xobjects?.get(nameOf(operands[0]) ?? '')
					const r = refOf(target)
					const form = r === undefined ? undefined : objects.get(r)
					const d = dictOf(form?.value)
					if (form?.stream && nameOf(d?.get('Subtype')) === 'Form') {
						const own = dictOf(resolve(d?.get('Resources')))
						runContent(form.stream, own ?? resources, page, depth + 1)
					}
				} else if (op === 'BI') {
					// An inline image: skip to its end.
					const end = lexer.text.indexOf('EI', lexer.at)
					lexer.at = end < 0 ? lexer.text.length : end + 2
				}
				operands.length = 0
			} else operands.push(v)
		}
	}
	const pages: PdfPageFacts[] = []
	const walk = (node: Value | undefined, inherited: { box?: Value; resources?: Value }) => {
		const d = dictOf(resolve(node))
		if (!d) return
		const box = d.get('MediaBox') ?? inherited.box
		const resources = d.get('Resources') ?? inherited.resources
		if (nameOf(d.get('Type')) === 'Pages') {
			const kids = resolve(d.get('Kids'))
			if (Array.isArray(kids)) for (const kid of kids) walk(kid, { box, resources })
			return
		}
		const media = (resolve(box) as number[] | undefined) ?? [0, 0, 0, 0]
		const page: PdfPageFacts = {
			width: (media[2] ?? 0) - (media[0] ?? 0),
			height: (media[3] ?? 0) - (media[1] ?? 0),
			text: '',
			fills: [],
		}
		const contents = resolve(d.get('Contents'))
		const refs = Array.isArray(contents) ? contents : [d.get('Contents')]
		const parts = refs
			.map((r) => objects.get(refOf(r) ?? -1)?.stream)
			.filter((s): s is Uint8Array => s !== undefined)
		const all = new Uint8Array(parts.reduce((n, p) => n + p.length + 1, 0))
		let at = 0
		for (const p of parts) {
			all.set(p, at)
			all[at + p.length] = 10
			at += p.length + 1
		}
		runContent(all, dictOf(resolve(resources)), page, 0)
		pages.push(page)
	}
	walk(catalog?.get('Pages'), {})
	return { header, endsWithEof, pages, fonts }
}

/** Whether a fill is the colour `#rrggbb`, each channel within `tolerance`. */
export function isFill(fill: [number, number, number], hex: string, tolerance = 0.005): boolean {
	const channels = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255)
	return fill.every((c, i) => Math.abs(c - (channels[i] ?? 0)) <= tolerance)
}
