import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { getSchema } from '@tiptap/core'
import { beforeAll, describe, expect, it } from 'vitest'
import init, { read_text, write_text } from '../../core-pkg/board'
import { fromDoc, toDoc } from './convert'
import { plainExtensions, singleLine } from './extensions'

/**
 * The plain mode of the text editor (avatar-smileys, design D4): the name of an avatar has one line
 * and no format. The editor of a kind whose text is `plain` holds no mark and no block, and what is
 * typed stays as typed through the codec of the core.
 */
beforeAll(async () => {
	await init({ module_or_path: readFileSync(join(__dirname, '../../core-pkg/board_bg.wasm')) })
})

describe('The extensions of a plain text', () => {
	const extensions = plainExtensions(() => {})
	const schema = getSchema(extensions)

	it('hold a document, a paragraph and text, and no other node', () => {
		expect(Object.keys(schema.nodes).sort()).toEqual(['doc', 'paragraph', 'text'])
	})

	it('hold no mark', () => {
		expect(Object.keys(schema.marks)).toEqual([])
	})

	it('hold none of the formatting, list, alignment or block extensions', () => {
		const names = extensions.map((e) => e.name)
		for (const formatting of [
			'bold',
			'italic',
			'underline',
			'link',
			'heading',
			'bulletList',
			'listItem',
			'textAlign',
			'blocks',
		]) {
			expect(names, formatting).not.toContain(formatting)
		}
	})
})

describe('A line feed in a plain text', () => {
	it('becomes a space', () => {
		expect(singleLine('Alice\nMartin')).toBe('Alice Martin')
		expect(singleLine('Alice\r\nMartin')).toBe('Alice Martin')
		expect(singleLine('Alice\rMartin')).toBe('Alice Martin')
	})

	it('becomes one space whatever surrounds it', () => {
		expect(singleLine('Alice \n\n  Martin')).toBe('Alice Martin')
	})

	it('leaves a text with no line feed as it is', () => {
		expect(singleLine('Alice  Martin')).toBe('Alice  Martin')
		expect(singleLine('')).toBe('')
	})
})

describe('A name with characters of the format', () => {
	const typed = '*a* # [b](c)'
	const doc = {
		type: 'doc',
		content: [{ type: 'paragraph', content: [{ type: 'text', text: typed }] }],
	}

	it('goes through the codec and back unchanged', () => {
		const written = write_text(fromDoc(doc))
		const back = fromDoc(toDoc(read_text(written)))
		expect(back.paragraphs).toHaveLength(1)
		const [paragraph] = back.paragraphs
		expect(paragraph?.block).toBe('plain')
		expect(paragraph?.align).toBe('left')
		expect(paragraph?.runs).toEqual([{ text: typed, bold: false, italic: false, underline: false }])
	})

	it('is written without a marker of alignment or block', () => {
		const written = write_text(
			fromDoc({
				...doc,
				content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Alice' }] }],
			}),
		)
		expect(written).toBe('Alice')
	})
})
