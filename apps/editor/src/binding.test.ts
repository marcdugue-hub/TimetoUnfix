import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import init, { link_address, read_text, write_text } from './core-pkg/board'

/**
 * The binding of the text format, loaded in Node the way the page loads it in a browser: a text
 * string goes to the core and comes back unchanged (rich-post-it, group 3). The grammar itself is
 * tested by `cargo test`; this checks the boundary.
 */
beforeAll(async () => {
	await init({ module_or_path: readFileSync(join(__dirname, 'core-pkg/board_bg.wasm')) })
})

describe('The text binding', () => {
	it('reads a string to its structure', () => {
		const text = read_text('# Titre\n::center:: un **deux** [site](https://a.org)')
		expect(text.paragraphs).toHaveLength(2)
		expect(text.paragraphs[0]).toMatchObject({ align: 'left', block: 'h1' })
		expect(text.paragraphs[1]?.align).toBe('center')
		expect(text.paragraphs[1]?.runs).toEqual([
			{ text: 'un ', bold: false, italic: false, underline: false },
			{ text: 'deux', bold: true, italic: false, underline: false },
			{ text: ' ', bold: false, italic: false, underline: false },
			{ text: 'site', bold: false, italic: false, underline: false, link: 'https://a.org' },
		])
	})

	it.each([
		'un **deux** ++*trois*++',
		'# Titre\n### Sous-titre\n- Point',
		'::center:: Au centre\n::right:: ## À droite\nÀ gauche',
		'2 \\* 3 \\+\\+ 4 \\[x\\] \\\\ # - ::fin::',
		'a\n\nb',
		'[unFIX](https://unfix.com) et 😀',
	])('writes back the string it read: %s', (source) => {
		expect(write_text(read_text(source))).toBe(source)
	})

	it('reads any string without failing and writes it canonically', () => {
		const source = '**ouvert, [mal](formé, ++ ::centre:: \\'
		expect(read_text(source).paragraphs).toHaveLength(1)
		expect(write_text(read_text(source))).toBe(
			'\\*\\*ouvert, \\[mal\\](formé, \\+\\+ ::centre:: \\\\',
		)
	})

	it('drops a link of an unsafe scheme when it writes', () => {
		const text = read_text('[x](https://a.org)')
		const run = text.paragraphs[0]?.runs[0]
		if (!run) throw new Error('no run')
		run.link = 'javascript:alert(1)'
		expect(write_text(text)).toBe('x')
	})

	it('completes and checks the address of a link', () => {
		expect(link_address('exemple.org')).toBe('https://exemple.org')
		expect(link_address('javascript:alert(1)')).toBeUndefined()
	})
})
