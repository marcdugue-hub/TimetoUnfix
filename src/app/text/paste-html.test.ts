// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import type { Block, Paragraph, RichText, Run } from '../../core-pkg/board'
import { htmlToRichText } from './paste-html'
import chromePage from './paste-samples/chrome-page.html?raw'
import googleDocs from './paste-samples/google-docs.html?raw'
import notion from './paste-samples/notion.html?raw'
import slack from './paste-samples/slack.html?raw'
import vscode from './paste-samples/vscode.html?raw'
import word from './paste-samples/word.html?raw'

const run = (text: string, marks: Partial<Run> = {}): Run => ({
	text,
	bold: false,
	italic: false,
	underline: false,
	strike: false,
	...marks,
})
const bold = (text: string): Run => run(text, { bold: true })
const italic = (text: string): Run => run(text, { italic: true })
const underline = (text: string): Run => run(text, { underline: true })
const strike = (text: string): Run => run(text, { strike: true })
const link = (text: string, url: string): Run => run(text, { link: url })
const para = (runs: Run[], block: Block = 'plain'): Paragraph => ({ align: 'left', block, runs })

/** The structure an HTML gives. */
const text = (html: string): RichText => htmlToRichText(html).text
/** The structure of a text of one paragraph. */
const line = (...runs: Run[]): RichText => ({ paragraphs: [para(runs)] })
/** The structure of several paragraphs. */
const lines = (...paragraphs: Paragraph[]): RichText => ({ paragraphs })
const bullet = (...runs: Run[]): Paragraph => para(runs, 'bullet')
const plain = (...runs: Run[]): Paragraph => para(runs)

describe('A pasted HTML keeps the formatting the text format can hold', () => {
	it('Bold from tags is kept', () => {
		expect(text('<b>Plan</b> de la <strong>semaine</strong>')).toEqual(
			line(bold('Plan'), run(' de la '), bold('semaine')),
		)
	})

	it('Italic and underline from tags are kept', () => {
		expect(text('<i>un</i> <em>deux</em> <u>trois</u>')).toEqual(
			line(italic('un'), run(' '), italic('deux'), run(' '), underline('trois')),
		)
	})

	it('Strikethrough from tags is kept', () => {
		expect(text('<s>un</s> <del>deux</del> <strike>trois</strike>')).toEqual(
			line(strike('un'), run(' '), strike('deux'), run(' '), strike('trois')),
		)
		expect(text(slack)).toEqual(
			line(
				bold('gras'),
				run(' '),
				italic('penché'),
				run(' '),
				strike('barré'),
				run(' '),
				link('unFIX', 'https://unfix.com'),
				run(' x = 1'),
			),
		)
	})

	it('The styles of Google Docs are read', () => {
		expect(
			text(
				'<b style="font-weight:normal;" id="docs-internal-guid-1"><span style="font-weight:700">Gras</span> <span style="font-style:italic">penché</span> <span style="text-decoration:underline">souligné</span> <span style="text-decoration:line-through">barré</span> normal</b>',
			),
		).toEqual(
			line(
				bold('Gras'),
				run(' '),
				italic('penché'),
				run(' '),
				underline('souligné'),
				run(' '),
				strike('barré'),
				run(' normal'),
			),
		)
		expect(text(googleDocs)).toEqual({
			paragraphs: [
				para([bold('Plan'), run(' de la '), italic('semaine')]),
				para([]),
				para([
					link('unFIX', 'https://unfix.com/'),
					run(' '),
					strike('ancien'),
					underline(' souligné'),
				]),
			],
		})
	})

	it('A weight under 600 is not bold', () => {
		expect(
			text(
				'<span style="font-weight:600">a</span> <span style="font-weight:500">b</span> <b><span style="font-weight:400">c</span></b>',
			),
		).toEqual(line(bold('a'), run(' b c')))
		expect(
			text(
				'<span style="font-weight: bold">a</span><span style="font-weight:normal">b</span><b style="font-weight:lighter">c</b><i style="font-style:normal">d</i>',
			),
		).toEqual(line(bold('a'), run('bcd')))
	})

	it('Links of the accepted schemes are kept', () => {
		expect(
			text(
				'<a href="https://unfix.com">unFIX</a> <a href="MAILTO:team@unfix.com">écrire</a> <a href="ftp://unfix.com">ftp</a> <a href="/relatif">rel</a> <a href="javascript:alert(1)">js</a> <a>rien</a> <a href="http://unfix.com/a">http</a>',
			),
		).toEqual(
			line(
				link('unFIX', 'https://unfix.com'),
				run(' '),
				link('écrire', 'MAILTO:team@unfix.com'),
				run(' ftp rel js rien '),
				link('http', 'http://unfix.com/a'),
			),
		)
	})

	it('A link is not underlined twice', () => {
		expect(
			text(
				'<a href="https://unfix.com"><span style="text-decoration:underline">unFIX</span></a> <a href="https://unfix.com"><u>bis</u></a>',
			),
		).toEqual(line(link('unFIX', 'https://unfix.com'), run(' '), link('bis', 'https://unfix.com')))
	})

	it('A bulleted list gives flat bullets', () => {
		expect(text('<ul><li>Un</li><li>Deux<ul><li>Sous</li></ul></li><li>Trois</li></ul>')).toEqual(
			lines(bullet(run('Un')), bullet(run('Deux')), bullet(run('Sous')), bullet(run('Trois'))),
		)
		expect(text(notion)).toEqual(
			lines(
				plain(bold('Plan')),
				plain(run('Texte '), bold('gras')),
				bullet(run('Un')),
				bullet(run('Deux')),
				bullet(run('Sous')),
				plain(bold('Suite')),
				plain(run('1. Premier')),
			),
		)
	})

	it('A numbered list gives numbered lines', () => {
		expect(
			text('<ol><li>Un</li><li><b>Deux</b></li></ol><ol start="7"><li>Sept</li></ol>'),
		).toEqual(lines(plain(run('1. Un')), plain(run('2. '), bold('Deux')), plain(run('7. Sept'))))
		expect(text('<ol start="x"><li>Un</li></ol>')).toEqual(line(run('1. Un')))
	})

	it('A Word list gives bullets', () => {
		expect(text(word)).toEqual(
			lines(
				bullet(run('Un')),
				bullet(bold('Deux')),
				plain(run('Texte rouge')),
				plain(run('1.  Premier')),
			),
		)
	})

	it('Headings become bold lines', () => {
		expect(text('<h1>Titre</h1><h4>Sous-titre</h4><p>Texte</p>')).toEqual(
			lines(plain(bold('Titre')), plain(bold('Sous-titre')), plain(run('Texte'))),
		)
		expect(text('<h2><span style="font-weight:400">Plan</span></h2>')).toEqual(line(bold('Plan')))
	})

	it('A table is flattened with its header in bold', () => {
		expect(
			text(
				'<table><thead><tr><th>Équipe</th><th>Rôle</th></tr></thead><tbody><tr><td>Ops</td><td>Run</td></tr><tr><td>Dev</td><td></td></tr></tbody></table>',
			),
		).toEqual(lines(plain(bold('Équipe — Rôle')), plain(run('Ops — Run')), plain(run('Dev'))))
		expect(
			text(
				'<table><tr><th>A</th><th>B</th></tr><tr><td><p>1</p><p>un</p></td><td><i>2</i></td></tr><tr><td></td><td> </td></tr></table>',
			),
		).toEqual(lines(plain(bold('A — B')), plain(run('1 un — '), italic('2'))))
		expect(text('<p>Avant</p><table><tr><td>1</td><th>2</th></tr></table>')).toEqual(
			lines(plain(run('Avant')), plain(run('1 — 2'))),
		)
	})

	it('Paragraphs and line breaks of the HTML are kept', () => {
		expect(
			text('<p>Un</p>\n  <p>Deux   trois</p><div>quatre<br>cinq</div><p><br></p><p>six</p>'),
		).toEqual(
			lines(
				plain(run('Un')),
				plain(run('Deux trois')),
				plain(run('quatre')),
				plain(run('cinq')),
				plain(),
				plain(run('six')),
			),
		)
		expect(text('<pre>a  b\n\n<b>c</b></pre>')).toEqual(
			lines(plain(run('a  b')), plain(), plain(bold('c'))),
		)
		expect(
			text(
				'<html><body>\r\n<!--StartFragment--><b>Plan</b>&nbsp;x<!--EndFragment-->\r\n</body></html>',
			),
		).toEqual(line(bold('Plan'), run(' x')))
	})

	it('Colors, fonts, sizes and images are dropped', () => {
		expect(
			text(
				'<p class="x" style="color:red;font-family:Comic Sans MS;font-size:30px;background:yellow;text-align:center">Plan <img src="https://unfix.com/a.png"> <span style="color:blue">bleu</span> <mark>m</mark></p>',
			),
		).toEqual(line(run('Plan bleu m')))
		expect(htmlToRichText(chromePage)).toEqual({
			text: lines(
				plain(bold('Plan')),
				plain(run('Une '), link('Base', 'https://unfix.com/base'), run(' et x.')),
				plain(run('finrouge')),
			),
			code: false,
		})
	})

	it('Format characters of the HTML stay characters', () => {
		expect(text('<p>2 * 3 = 6, **pas gras**, # pas un titre, [x](https://unfix.com)</p>')).toEqual(
			line(run('2 * 3 = 6, **pas gras**, # pas un titre, [x](https://unfix.com)')),
		)
	})

	it('A hostile HTML yields a safe text', () => {
		const hostile =
			'<script>window.pwned = 1</script><img src="https://unfix.com/x.png" onerror="window.pwned = 2"><b onclick="window.pwned = 3" onmouseover="window.pwned = 4">gras</b> <a href="javascript:window.pwned = 5">clic</a><style>body { display: none }</style><template><b>modele</b></template><noscript>ns</noscript><iframe src="https://unfix.com"></iframe><textarea>zone</textarea><select><option>choix</option></select>'
		expect(text(hostile)).toEqual(line(bold('gras'), run(' clic')))
		expect((window as unknown as { pwned?: number }).pwned).toBeUndefined()
		expect(() => text('<b><i>x</b>y</i><p<<table><td>z')).not.toThrow()
		expect(text('')).toEqual({ paragraphs: [] })
		expect(
			htmlToRichText('<b>x</b>', () => {
				throw new Error('a parser that fails')
			}),
		).toEqual({ text: { paragraphs: [] }, code: false })
	})

	it('A copy of code is read from its plain text', () => {
		expect(htmlToRichText(vscode).code).toBe(true)
		expect(htmlToRichText('<pre>const a = 2 * 3;</pre>').code).toBe(true)
		expect(htmlToRichText('<p>Voir</p><pre>x = 1</pre><p>fin</p>').code).toBe(false)
		expect(htmlToRichText(googleDocs).code).toBe(false)
		expect(htmlToRichText('').code).toBe(false)
	})
})
