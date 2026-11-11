// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import type { Block, Paragraph, RichText, Run } from '../../core-pkg/board'
import { htmlToRichText } from './paste-html'
import googleDocs from './paste-samples/google-docs.html?raw'
import slack from './paste-samples/slack.html?raw'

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
})
