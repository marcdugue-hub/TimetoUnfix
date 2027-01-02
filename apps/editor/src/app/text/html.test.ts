import { describe, expect, it } from 'vitest'
import type { Paragraph, Run } from '../../core-pkg/board'
import { richTextToHtml } from './html'

const run = (text: string, marks: Partial<Run> = {}): Run => ({
	text,
	bold: false,
	italic: false,
	underline: false,
	...marks,
})
const plain = (...runs: Run[]): Paragraph => ({ align: 'left', block: 'plain', runs })
const html = (...paragraphs: Paragraph[]) => richTextToHtml({ paragraphs })

describe('HTML of a text', () => {
	it('draws a paragraph and an empty paragraph with a line', () => {
		expect(html(plain(run('Bonjour')), plain())).toBe('<p>Bonjour</p><p><br></p>')
	})

	it('nests the marks from the outside in: link, underline, bold, italic', () => {
		const all = run('x', { bold: true, italic: true, underline: true, link: 'https://a.org' })
		expect(html(plain(all))).toBe(
			'<p><a href="https://a.org" rel="noopener noreferrer"><u><strong><em>x</em></strong></u></a></p>',
		)
	})

	it('draws headings of level 1 to 3', () => {
		expect(
			html(
				{ align: 'left', block: 'h1', runs: [run('Un')] },
				{ align: 'left', block: 'h2', runs: [run('Deux')] },
				{ align: 'left', block: 'h3', runs: [] },
			),
		).toBe('<h1>Un</h1><h2>Deux</h2><h3><br></h3>')
	})

	it('puts consecutive bullet items in one list, each with a paragraph', () => {
		const bullet = (text: string): Paragraph => ({
			align: 'left',
			block: 'bullet',
			runs: text ? [run(text)] : [],
		})
		expect(html(bullet('a'), bullet('b'), plain(run('c')), bullet(''))).toBe(
			'<ul><li><p>a</p></li><li><p>b</p></li></ul><p>c</p><ul><li><p><br></p></li></ul>',
		)
	})

	it('writes the alignment of a paragraph that is not left', () => {
		expect(html({ align: 'center', block: 'plain', runs: [run('x')] })).toBe(
			'<p style="text-align: center">x</p>',
		)
		expect(html({ align: 'right', block: 'h2', runs: [run('x')] })).toBe(
			'<h2 style="text-align: right">x</h2>',
		)
		expect(html({ align: 'right', block: 'bullet', runs: [run('x')] })).toBe(
			'<ul><li><p style="text-align: right">x</p></li></ul>',
		)
	})

	it('shows markup as characters', () => {
		expect(html(plain(run('<script>alert("x")</script> & <b>')))).toBe(
			'<p>&lt;script&gt;alert("x")&lt;/script&gt; &amp; &lt;b&gt;</p>',
		)
	})

	it('escapes the address of a link', () => {
		const out = html(plain(run('x', { link: 'https://a.org/?q="1"&r=<2>' })))
		expect(out).toContain('href="https://a.org/?q=&quot;1&quot;&amp;r=&lt;2&gt;"')
		expect(out).not.toContain('"1"')
	})
})

describe('Strikethrough', () => {
	it('The line through is drawn in the editor and on the board', () => {
		expect(html(plain(run('un '), run('deux', { strike: true })))).toBe('<p>un <s>deux</s></p>')
		const all = run('x', {
			bold: true,
			italic: true,
			underline: true,
			strike: true,
			link: 'https://a.org',
		})
		expect(html(plain(all))).toBe(
			'<p><a href="https://a.org" rel="noopener noreferrer"><u><s><strong><em>x</em></strong></s></u></a></p>',
		)
	})
})
