import type { JSONContent } from '@tiptap/core'
import type { Align, Block, Paragraph, RichText, Run } from '../../core-pkg/board'

/**
 * The conversion between the structure of a text (given by the core) and the document of the
 * editor, both ways (rich-post-it, design D6). Two pure functions with no rule of the format in
 * them: the grammar, the escapes and the canonical form are the core's, and the page never parses
 * the string.
 */

const HEADINGS = { h1: 1, h2: 2, h3: 3 } as const

function marks(run: Run): NonNullable<JSONContent['marks']> {
	const out: NonNullable<JSONContent['marks']> = []
	if (run.link) out.push({ type: 'link', attrs: { href: run.link } })
	if (run.underline) out.push({ type: 'underline' })
	if (run.strike) out.push({ type: 'strike' })
	if (run.bold) out.push({ type: 'bold' })
	if (run.italic) out.push({ type: 'italic' })
	return out
}

function runs(p: Paragraph): JSONContent[] {
	return p.runs
		.filter((r) => r.text !== '')
		.map((r) => {
			const m = marks(r)
			return m.length > 0
				? { type: 'text', text: r.text, marks: m }
				: { type: 'text', text: r.text }
		})
}

function paragraph(p: Paragraph): JSONContent {
	const content = runs(p)
	const attrs = { textAlign: p.align }
	if (p.block === 'h1' || p.block === 'h2' || p.block === 'h3') {
		return {
			type: 'heading',
			attrs: { ...attrs, level: HEADINGS[p.block] },
			...(content.length > 0 && { content }),
		}
	}
	return { type: 'paragraph', attrs, ...(content.length > 0 && { content }) }
}

/**
 * The document of the editor for a structure. An empty text is one empty paragraph with the
 * alignment of the kind (`empty`): the first paragraph of a label is created as the kind says.
 */
export function toDoc(text: RichText, empty: Align = 'left'): JSONContent {
	// What the core reads from the empty string: one plain, left, empty paragraph.
	const [only] = text.paragraphs
	if (
		text.paragraphs.length <= 1 &&
		(!only || (only.runs.length === 0 && only.block === 'plain' && only.align === 'left'))
	) {
		return { type: 'doc', content: [{ type: 'paragraph', attrs: { textAlign: empty } }] }
	}
	const blocks: JSONContent[] = []
	for (const p of text.paragraphs) {
		const item = { type: 'listItem', content: [paragraph({ ...p, block: 'plain' })] }
		const last = blocks[blocks.length - 1]
		if (p.block !== 'bullet') blocks.push(paragraph(p))
		else if (last?.type === 'bulletList') last.content?.push(item)
		else blocks.push({ type: 'bulletList', content: [item] })
	}
	if (blocks.length === 0) blocks.push({ type: 'paragraph', attrs: { textAlign: empty } })
	return { type: 'doc', content: blocks }
}

function align(attrs: JSONContent['attrs']): Align {
	const a = attrs?.textAlign
	return a === 'center' || a === 'right' ? a : 'left'
}

function readRuns(content: JSONContent[] | undefined): Run[] {
	const out: Run[] = []
	for (const node of content ?? []) {
		if (node.type !== 'text' || !node.text) continue
		const names = new Set((node.marks ?? []).map((m) => m.type))
		const link = (node.marks ?? []).find((m) => m.type === 'link')?.attrs?.href
		out.push({
			text: node.text,
			bold: names.has('bold'),
			italic: names.has('italic'),
			underline: names.has('underline'),
			...(names.has('strike') && { strike: true }),
			...(typeof link === 'string' && link !== '' && { link }),
		})
	}
	return out
}

function readBlock(node: JSONContent, bullet: boolean): Paragraph[] {
	if (node.type === 'bulletList') {
		return (node.content ?? []).flatMap((item) =>
			(item.content ?? []).flatMap((inner) => readBlock(inner, true)),
		)
	}
	const level = Number(node.attrs?.level)
	const block: Block = bullet
		? 'bullet'
		: node.type === 'heading' && (level === 1 || level === 2 || level === 3)
			? (`h${level}` as Block)
			: 'plain'
	return [{ align: align(node.attrs), block, runs: readRuns(node.content) }]
}

/** The structure of the editor's document. The core normalizes it when it writes it. */
export function fromDoc(doc: JSONContent): RichText {
	const paragraphs = (doc.content ?? []).flatMap((node) => readBlock(node, false))
	return {
		paragraphs: paragraphs.length > 0 ? paragraphs : [{ align: 'left', block: 'plain', runs: [] }],
	}
}
