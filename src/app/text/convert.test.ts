import { getSchema } from '@tiptap/core'
import { Node } from '@tiptap/pm/model'
import { describe, expect, it } from 'vitest'
import type { Align, Block, Paragraph, RichText, Run } from '../../core-pkg/board'
import { fromDoc, toDoc } from './convert'
import { textExtensions } from './extensions'

const run = (text: string, marks: Partial<Run> = {}): Run => ({
	text,
	bold: false,
	italic: false,
	underline: false,
	...marks,
})
const para = (runs: Run[], block: Block = 'plain', align: Align = 'left'): Paragraph => ({
	align,
	block,
	runs,
})

const schema = getSchema(textExtensions())

/** What ProseMirror itself accepts: the JSON must build a valid document of the schema. */
function check(doc: ReturnType<typeof toDoc>): void {
	Node.fromJSON(schema, doc).check()
}

describe('Structure to editor document and back', () => {
	it('is the identity for every block and alignment', () => {
		const blocks: Block[] = ['plain', 'h1', 'h2', 'h3', 'bullet']
		const aligns: Align[] = ['left', 'center', 'right']
		for (const block of blocks) {
			for (const align of aligns) {
				const text: RichText = { paragraphs: [para([run('Texte')], block, align)] }
				check(toDoc(text))
				expect(fromDoc(toDoc(text)), `${block} ${align}`).toEqual(text)
			}
		}
	})

	it('is the identity for every mark and for the marks together', () => {
		const marks: Partial<Run>[] = [
			{ bold: true },
			{ italic: true },
			{ underline: true },
			{ link: 'https://unfix.com' },
			{ bold: true, italic: true },
			{ bold: true, italic: true, underline: true, link: 'mailto:a@b.org' },
		]
		for (const m of marks) {
			const text: RichText = { paragraphs: [para([run('a '), run('mot', m), run(' b')])] }
			check(toDoc(text))
			expect(fromDoc(toDoc(text)), JSON.stringify(m)).toEqual(text)
		}
	})

	it('keeps empty paragraphs, in the middle of other blocks', () => {
		const text: RichText = {
			paragraphs: [
				para([run('a')]),
				para([]),
				para([], 'bullet'),
				para([], 'h2', 'center'),
				para([run('b')], 'bullet'),
			],
		}
		check(toDoc(text))
		expect(fromDoc(toDoc(text))).toEqual(text)
	})

	it('puts consecutive bullet items in one list', () => {
		const text: RichText = {
			paragraphs: [
				para([run('a')], 'bullet'),
				para([run('b')], 'bullet', 'right'),
				para([run('c')]),
				para([run('d')], 'bullet'),
			],
		}
		const doc = toDoc(text)
		expect((doc.content ?? []).map((n) => n.type)).toEqual([
			'bulletList',
			'paragraph',
			'bulletList',
		])
		expect(doc.content?.[0]?.content).toHaveLength(2)
	})

	it('keeps the address of a link', () => {
		const doc = toDoc({
			paragraphs: [para([run('x', { link: 'https://a.org/p?q=1&r=2' })])],
		})
		const mark = doc.content?.[0]?.content?.[0]?.marks?.[0]
		expect(mark).toMatchObject({ type: 'link', attrs: { href: 'https://a.org/p?q=1&r=2' } })
	})

	it('gives an empty text one empty paragraph', () => {
		const doc = toDoc({ paragraphs: [] })
		check(doc)
		expect(fromDoc(doc)).toEqual({ paragraphs: [para([])] })
	})

	it('reads a document from the editor with its marks in any order', () => {
		const text = fromDoc({
			type: 'doc',
			content: [
				{
					type: 'paragraph',
					attrs: { textAlign: 'center' },
					content: [
						{
							type: 'text',
							text: 'x',
							marks: [
								{ type: 'italic' },
								{ type: 'link', attrs: { href: 'https://a.org' } },
								{ type: 'bold' },
							],
						},
					],
				},
			],
		})
		expect(text.paragraphs[0]).toEqual(
			para([run('x', { bold: true, italic: true, link: 'https://a.org' })], 'plain', 'center'),
		)
	})
})

describe('Schema of the editor', () => {
	it('refuses a nested list', () => {
		const nested = {
			type: 'doc',
			content: [
				{
					type: 'bulletList',
					content: [
						{
							type: 'listItem',
							content: [
								{ type: 'paragraph', content: [{ type: 'text', text: 'a' }] },
								{
									type: 'bulletList',
									content: [
										{
											type: 'listItem',
											content: [{ type: 'paragraph', content: [{ type: 'text', text: 'b' }] }],
										},
									],
								},
							],
						},
					],
				},
			],
		}
		expect(() => Node.fromJSON(schema, nested).check()).toThrow()
	})

	it('has only the nodes and marks of the format', () => {
		expect(Object.keys(schema.nodes).sort()).toEqual(
			['bulletList', 'doc', 'heading', 'listItem', 'paragraph', 'text'].sort(),
		)
		// The strikethrough is a mark of the format since change `text-marks`.
		expect(Object.keys(schema.marks).sort()).toEqual([
			'bold',
			'italic',
			'link',
			'strike',
			'underline',
		])
	})
})

describe('The alignment of an empty label', () => {
	const emptyText: RichText = { paragraphs: [para([])] }

	it('is the one of the kind for the first paragraph', () => {
		for (const align of ['left', 'center'] as const) {
			const doc = toDoc(emptyText, align)
			check(doc)
			expect(doc.content?.[0]?.attrs?.textAlign).toBe(align)
		}
	})

	it('keeps the alignment of a text that has one', () => {
		const right: RichText = { paragraphs: [para([], 'plain', 'right')] }
		expect(toDoc(right, 'center').content?.[0]?.attrs?.textAlign).toBe('right')
		const centered: RichText = { paragraphs: [para([run('x')], 'plain', 'center')] }
		expect(fromDoc(toDoc(centered, 'left'))).toEqual(centered)
	})

	it('does not move a text that has words: a left paragraph stays left in a centered kind', () => {
		const left: RichText = { paragraphs: [para([run('Design')])] }
		expect(fromDoc(toDoc(left, 'center'))).toEqual(left)
	})
})

describe('Text is stored as one string in a Markdown-inspired format', () => {
	it('Strikethrough takes its place in the fixed order', () => {
		const all = run('mot', {
			bold: true,
			italic: true,
			underline: true,
			strike: true,
			link: 'https://a.org',
		})
		const doc = toDoc({ paragraphs: [para([all])] })
		const text = doc.content?.[0]?.content?.[0]
		expect(text?.marks?.map((m) => m.type)).toEqual([
			'link',
			'underline',
			'strike',
			'bold',
			'italic',
		])
		const back = fromDoc({
			type: 'doc',
			content: [
				{
					type: 'paragraph',
					content: [
						{ type: 'text', text: 'a', marks: [{ type: 'strike' }] },
						{ type: 'text', text: 'b' },
					],
				},
			],
		})
		expect(back.paragraphs[0]?.runs[0]?.strike).toBe(true)
		expect(back.paragraphs[0]?.runs[1]?.strike ?? false).toBe(false)
	})
})
