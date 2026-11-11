import { expect, type Page, test } from '@playwright/test'
import type { Shape } from '../src/core-pkg/board'
import {
	externalOpened,
	installHostCommands,
	modifier,
	openEditor,
	type PasteSpec,
	pasteData,
	readShapes,
	toScreen,
} from './helpers'

/**
 * Change `paste-markdown` (issue #148): a pasted text keeps the formatting that the text format
 * can hold, from the HTML of the clipboard or from Markdown in its plain text (spec `clipboard`,
 * "A pasted HTML keeps the formatting the text format can hold", "A pasted Markdown text is read
 * as formatting"; spec `rich-text`, "A formatted text pasted into an open text is converted like a
 * paste on the board").
 */

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

// ---------------------------------------------------------------- helpers

/** A document point of free board. */
const AT = { x: 600, y: 300 }

/** Pastes on the board with the pointer over AT; gives the one shape the paste added. */
async function pasteOnBoard(page: Page, spec: PasteSpec): Promise<Shape> {
	const screen = await toScreen(page, AT)
	await page.mouse.move(screen.x, screen.y)
	const before = new Set((await readShapes(page)).map((s) => s.id))
	await pasteData(page, spec)
	const added = (await readShapes(page)).filter((s) => !before.has(s.id))
	expect(added).toHaveLength(1)
	expect(added[0]?.kind).toBe('text')
	return added[0] as Shape
}

const drawn = (page: Page, id: string) => page.getByTestId(`text-${id}`)

/** The lines a free Text draws, one per paragraph. */
async function drawnLines(page: Page, id: string): Promise<string[]> {
	return drawn(page, id)
		.locator('p')
		.evaluateAll((ps) => ps.map((p) => p.textContent ?? ''))
}

/** The texts of the elements of a mark (`strong`, `em`, `u`, `s`, `a`) a free Text draws. */
async function marked(page: Page, id: string, selector: string): Promise<string[]> {
	return drawn(page, id)
		.locator(selector)
		.evaluateAll((nodes) => nodes.map((n) => n.textContent ?? ''))
}

/** The HTML of a bulleted list of Word, as its clipboard holds it, for the given items. */
function wordList(items: string[]): string {
	const item = (text: string) =>
		`<p class=MsoListParagraphCxSpMiddle style='text-indent:-18.0pt;mso-list:l0 level1 lfo1'><![if !supportLists]><span style='font-family:Symbol;mso-fareast-font-family:Symbol'><span style='mso-list:Ignore'>·<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;\n</span></span></span><![endif]>${text}<o:p></o:p></p>\n`
	return `<html xmlns:o="urn:schemas-microsoft-com:office:office"><head><meta name=Generator content="Microsoft Word 15"><style><!-- p.MsoListParagraph {margin-left:36.0pt;} --></style></head><body lang=FR>\r\n<!--StartFragment-->${items.map(item).join('')}<!--EndFragment-->\r\n</body></html>`
}

// ---------------------------------------------------------------- HTML

test.describe('A pasted HTML keeps the formatting the text format can hold', () => {
	test('Bold from tags is kept', async ({ page }) => {
		const pasted = await pasteOnBoard(page, {
			html: '<b>Plan</b> de la <strong>semaine</strong>',
		})
		expect(await marked(page, pasted.id, 'strong')).toEqual(['Plan', 'semaine'])
		expect(pasted.text).toBe('**Plan** de la **semaine**')
	})

	test('Italic and underline from tags are kept', async ({ page }) => {
		const pasted = await pasteOnBoard(page, { html: '<i>un</i> <em>deux</em> <u>trois</u>' })
		expect(pasted.text).toBe('*un* *deux* ++trois++')
	})

	test('Strikethrough from tags is kept', async ({ page }) => {
		const pasted = await pasteOnBoard(page, {
			html: '<s>un</s> <del>deux</del> <strike>trois</strike>',
		})
		expect(await marked(page, pasted.id, 's')).toEqual(['un', 'deux', 'trois'])
		expect(pasted.text).toBe('~~un~~ ~~deux~~ ~~trois~~')
	})

	test('The styles of Google Docs are read', async ({ page }) => {
		const pasted = await pasteOnBoard(page, {
			html: '<b style="font-weight:normal;" id="docs-internal-guid-1"><span style="font-weight:700">Gras</span> <span style="font-style:italic">penché</span> <span style="text-decoration:underline">souligné</span> <span style="text-decoration:line-through">barré</span> normal</b>',
		})
		expect(pasted.text).toBe('**Gras** *penché* ++souligné++ ~~barré~~ normal')
	})

	test('A weight under 600 is not bold', async ({ page }) => {
		const pasted = await pasteOnBoard(page, {
			html: '<span style="font-weight:600">a</span> <span style="font-weight:500">b</span> <b><span style="font-weight:400">c</span></b>',
		})
		expect(pasted.text).toBe('**a** b c')
	})

	test('Links of the accepted schemes are kept', async ({ page }) => {
		const pasted = await pasteOnBoard(page, {
			html: '<a href="https://unfix.com">unFIX</a> <a href="MAILTO:team@unfix.com">écrire</a> <a href="ftp://unfix.com">ftp</a> <a href="/relatif">rel</a>',
		})
		expect(await marked(page, pasted.id, 'a')).toEqual(['unFIX', 'écrire'])
		expect(pasted.text).toBe('[unFIX](https://unfix.com) [écrire](MAILTO:team@unfix.com) ftp rel')
	})

	test('A link is not underlined twice', async ({ page }) => {
		const pasted = await pasteOnBoard(page, {
			html: '<a href="https://unfix.com"><span style="text-decoration:underline">unFIX</span></a>',
		})
		expect(pasted.text).toBe('[unFIX](https://unfix.com)')
	})

	test('A bulleted list gives flat bullets', async ({ page }) => {
		const pasted = await pasteOnBoard(page, {
			html: '<ul><li>Un</li><li>Deux<ul><li>Sous</li></ul></li><li>Trois</li></ul>',
		})
		expect(pasted.text).toBe('- Un\n- Deux\n- Sous\n- Trois')
		const items = drawn(page, pasted.id).locator('li')
		await expect(items).toHaveCount(4)
		const lefts = await items.evaluateAll((lis) =>
			lis.map((li) => Math.round(li.getBoundingClientRect().left)),
		)
		expect(new Set(lefts).size).toBe(1)
	})

	test('A numbered list gives numbered lines', async ({ page }) => {
		const pasted = await pasteOnBoard(page, {
			html: '<ol><li>Un</li><li>Deux</li></ol><ol start="7"><li>Sept</li></ol>',
		})
		expect(await drawnLines(page, pasted.id)).toEqual(['1. Un', '2. Deux', '7. Sept'])
		await expect(drawn(page, pasted.id).locator('li')).toHaveCount(0)
	})

	test('A Word list gives bullets', async ({ page }) => {
		const pasted = await pasteOnBoard(page, { html: wordList(['Un', 'Deux']) })
		expect(pasted.text).toBe('- Un\n- Deux')
	})

	test('Headings become bold lines', async ({ page }) => {
		const pasted = await pasteOnBoard(page, {
			html: '<h1>Titre</h1><h4>Sous-titre</h4><p>Texte</p>',
		})
		expect(pasted.text).toBe('**Titre**\n**Sous-titre**\nTexte')
		await expect(drawn(page, pasted.id).locator('h1, h2, h3')).toHaveCount(0)
	})

	test('A table is flattened with its header in bold', async ({ page }) => {
		const pasted = await pasteOnBoard(page, {
			html: '<table><thead><tr><th>Équipe</th><th>Rôle</th></tr></thead><tbody><tr><td>Ops</td><td>Run</td></tr><tr><td>Dev</td><td></td></tr></tbody></table>',
		})
		expect(pasted.text).toBe('**Équipe — Rôle**\nOps — Run\nDev')
	})

	test('Paragraphs and line breaks of the HTML are kept', async ({ page }) => {
		const pasted = await pasteOnBoard(page, {
			html: '<p>Un</p>\n  <p>Deux   trois</p><div>quatre<br>cinq</div><p><br></p><p>six</p>',
		})
		expect(await drawnLines(page, pasted.id)).toEqual([
			'Un',
			'Deux trois',
			'quatre',
			'cinq',
			'',
			'six',
		])
	})

	test('Colors, fonts, sizes and images are dropped', async ({ page }) => {
		const pasted = await pasteOnBoard(page, {
			html: '<p class="x" style="color:red;font-family:Comic Sans MS;font-size:30px;background:yellow;text-align:center">Plan <img src="https://unfix.com/a.png"> <span style="color:blue">bleu</span> <mark>m</mark></p>',
		})
		expect(pasted.text).toBe('Plan bleu m')
		expect(pasted.textColor).toBeUndefined()
		expect(pasted.font).toBeUndefined()
		expect(
			await drawn(page, pasted.id)
				.locator('p')
				.evaluateAll((ps) => ps.map((p) => getComputedStyle(p).textAlign)),
		).toEqual(['left'])
		expect((await readShapes(page)).filter((s) => s.kind === 'image')).toEqual([])
	})

	test('Format characters of the HTML stay characters', async ({ page }) => {
		const characters = '2 * 3 = 6, **pas gras**, # pas un titre, [x](https://unfix.com)'
		const pasted = await pasteOnBoard(page, { html: `<p>${characters}</p>` })
		expect(await drawnLines(page, pasted.id)).toEqual([characters])
		await expect(drawn(page, pasted.id).locator('strong, em, a, h1')).toHaveCount(0)
		expect(pasted.text).toBe(
			'2 \\* 3 = 6, \\*\\*pas gras\\*\\*, # pas un titre, \\[x\\](https://unfix.com)',
		)
	})

	test('A hostile HTML yields a safe text', async ({ page }) => {
		await installHostCommands(page)
		await openEditor(page)
		const requests: string[] = []
		page.on('request', (r) => requests.push(r.url()))
		const pasted = await pasteOnBoard(page, {
			html: '<script>window.pwned = 1</script><img src="https://unfix.com/x.png" onerror="window.pwned = 2"><b onclick="window.pwned = 3" onmouseover="window.pwned = 4">gras</b> <a href="javascript:window.pwned = 5">clic</a><style>body { display: none }</style>',
		})
		expect(pasted.text).toBe('**gras** clic')
		await expect(drawn(page, pasted.id).locator('a')).toHaveCount(0)
		const point = await drawn(page, pasted.id).evaluate((root) => {
			const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
			for (let n = walker.nextNode(); n; n = walker.nextNode()) {
				const at = n.nodeValue?.indexOf('clic') ?? -1
				if (at < 0) continue
				const range = document.createRange()
				range.setStart(n, at)
				range.setEnd(n, at + 4)
				const b = range.getBoundingClientRect()
				return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
			}
			return null
		})
		if (!point) throw new Error('"clic" is not drawn')
		await page.mouse.move(point.x, point.y)
		const key = await modifier(page)
		await page.keyboard.down(key)
		await page.mouse.click(point.x, point.y)
		await page.keyboard.up(key)
		await page.waitForTimeout(300)
		expect(await page.evaluate(() => (window as { pwned?: number }).pwned)).toBeUndefined()
		expect(requests.filter((u) => u.includes('x.png'))).toEqual([])
		await expect(page.getByTestId('board')).toBeVisible()
		expect(await externalOpened(page)).toEqual([])
		expect(await page.locator('[onclick], [onerror], [onmouseover]').count()).toBe(0)
	})

	test('A copy of code is read from its plain text', async ({ page }) => {
		const pasted = await pasteOnBoard(page, {
			text: '**gras**',
			html: '<meta charset="utf-8"><div style="color: #cccccc;background-color: #1f1f1f;font-family: Menlo, Monaco, monospace;font-weight: normal;font-size: 12px;line-height: 18px;white-space: pre;"><div><span style="color: #569cd6;font-weight: bold;">**gras**</span></div></div>',
		})
		expect(await marked(page, pasted.id, 'strong')).toEqual(['gras'])
		expect(pasted.text).toBe('**gras**')
	})
})

// ---------------------------------------------------------------- Markdown

test.describe('A pasted Markdown text is read as formatting', () => {
	test('Markdown marks are converted', async ({ page }) => {
		const pasted = await pasteOnBoard(page, {
			text: '**gras** __fort__ *penché* _incliné_ ~~barré~~ ***les deux***',
		})
		expect(await marked(page, pasted.id, 'strong')).toEqual(['gras', 'fort', 'les deux'])
		expect(await marked(page, pasted.id, 'em')).toEqual(['penché', 'incliné', 'les deux'])
		expect(await marked(page, pasted.id, 's')).toEqual(['barré'])
		expect(pasted.text).toBe('**gras** **fort** *penché* *incliné* ~~barré~~ ***les deux***')
	})

	test('A Markdown link is converted', async ({ page }) => {
		const text = 'Voir [unFIX](https://unfix.com) et [écrire](mailto:team@unfix.com)'
		const pasted = await pasteOnBoard(page, { text })
		expect(await marked(page, pasted.id, 'a')).toEqual(['unFIX', 'écrire'])
		expect(pasted.text).toBe(text)
	})

	test('A Markdown link of another scheme keeps its text only', async ({ page }) => {
		const pasted = await pasteOnBoard(page, { text: '**Note** [clic](javascript:alert(1))' })
		expect(pasted.text).toBe('**Note** clic')
		await expect(drawn(page, pasted.id).locator('a')).toHaveCount(0)
	})

	test('A Markdown image is dropped', async ({ page }) => {
		const pasted = await pasteOnBoard(page, {
			text: '**Plan** ![logo](https://unfix.com/logo.png) fin',
		})
		expect(pasted.text).toBe('**Plan**  fin')
		expect((await readShapes(page)).filter((s) => s.kind === 'image')).toEqual([])
	})

	test('Markdown bullets become flat bullets', async ({ page }) => {
		const pasted = await pasteOnBoard(page, { text: '- Un\n* Deux\n+ Trois\n    - Sous' })
		expect(pasted.text).toBe('- Un\n- Deux\n- Trois\n- Sous')
		const items = drawn(page, pasted.id).locator('li')
		await expect(items).toHaveCount(4)
		const lefts = await items.evaluateAll((lis) =>
			lis.map((li) => Math.round(li.getBoundingClientRect().left)),
		)
		expect(new Set(lefts).size).toBe(1)
	})

	test('Markdown numbered lines stay numbered lines', async ({ page }) => {
		const pasted = await pasteOnBoard(page, { text: '1. Un\n2. **Deux**\n   3. Trois' })
		expect(await drawnLines(page, pasted.id)).toEqual(['1. Un', '2. Deux', '3. Trois'])
		expect(await marked(page, pasted.id, 'strong')).toEqual(['Deux'])
		await expect(drawn(page, pasted.id).locator('li')).toHaveCount(0)
	})

	test('Markdown headings become bold lines', async ({ page }) => {
		const pasted = await pasteOnBoard(page, { text: '# Titre\n###### Petit\n#pas-un-titre' })
		expect(pasted.text).toBe('**Titre**\n**Petit**\n\\#pas-un-titre')
		expect(await drawnLines(page, pasted.id)).toEqual(['Titre', 'Petit', '#pas-un-titre'])
		await expect(drawn(page, pasted.id).locator('h1, h2, h3')).toHaveCount(0)
	})

	test('A Markdown table is flattened with its header in bold', async ({ page }) => {
		const pasted = await pasteOnBoard(page, {
			text: '| Équipe | Rôle |\n|---|:--:|\n| Ops | **Run** |\n| Dev | a \\| b |',
		})
		expect(pasted.text).toBe('**Équipe — Rôle**\nOps — **Run**\nDev — a | b')
	})

	test('An isolated star or underscore is never converted', async ({ page }) => {
		const pasted = await pasteOnBoard(page, {
			text: '**Prix** : 2*3*4 = 24, a * b, snake_case_name et _x',
		})
		expect(await marked(page, pasted.id, 'strong')).toEqual(['Prix'])
		await expect(drawn(page, pasted.id).locator('em')).toHaveCount(0)
		expect(await drawnLines(page, pasted.id)).toEqual([
			'Prix : 2*3*4 = 24, a * b, snake_case_name et _x',
		])
	})

	test('A backslash escapes a Markdown character', async ({ page }) => {
		const pasted = await pasteOnBoard(page, { text: '**gras** et \\*étoiles\\*' })
		expect(await marked(page, pasted.id, 'strong')).toEqual(['gras'])
		await expect(drawn(page, pasted.id).locator('em')).toHaveCount(0)
		expect(await drawnLines(page, pasted.id)).toEqual(['gras et *étoiles*'])
	})

	test('A fenced code block is pasted raw', async ({ page }) => {
		const lines = ['```', '**gras**', '- point', '```']
		const pasted = await pasteOnBoard(page, { text: lines.join('\n') })
		expect(await drawnLines(page, pasted.id)).toEqual(lines)
		await expect(drawn(page, pasted.id).locator('strong, li')).toHaveCount(0)
	})

	test('A text that is mostly code is pasted raw', async ({ page }) => {
		const lines = ['const a = 2 * 3;', 'if (a) {', '  **b** = a;', '}']
		const pasted = await pasteOnBoard(page, { text: lines.join('\n') })
		expect(await drawnLines(page, pasted.id)).toEqual(lines)
		await expect(drawn(page, pasted.id).locator('strong')).toHaveCount(0)
	})

	test('A text with no Markdown construct is pasted as typed', async ({ page }) => {
		const pasted = await pasteOnBoard(page, { text: 'Prix: 2*3 et snake_case' })
		expect(await drawnLines(page, pasted.id)).toEqual(['Prix: 2*3 et snake_case'])
		await expect(drawn(page, pasted.id).locator('strong, em, s, u, a, li')).toHaveCount(0)
	})
})
