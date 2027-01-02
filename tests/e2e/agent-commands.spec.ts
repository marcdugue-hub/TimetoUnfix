import { expect, test } from '@playwright/test'
import type { Shape } from '../../apps/editor/src/core-pkg/board'
import {
	buildTtufx,
	cardPicture,
	editingId,
	eventLog,
	expectDrawnAsDocument,
	officialPixels,
	openEditor,
	openFile,
	pixelsOfShape,
	postIt,
	readDocument,
	readHistory,
	readShapes,
	redo,
	seed,
	undo,
} from './helpers'
import { command } from './helpers/agent'
import { pictureOf, pngOf } from './helpers/images'
import { boardBackground, pageControl } from './helpers/pages'

/** The command of the scenarios: the Base "Acme" with two Crews. */
const ACME = {
	op: 'create',
	kind: 'base',
	label: 'Acme',
	children: [
		{ kind: 'crewBar', label: 'Checkout' },
		{ kind: 'crewPlatform', label: 'Payments' },
	],
}

/** The page title of the web build, where the modified state shows (spec `undo-redo`). */
const MODIFIED = '• TimeToUnfix'
const CLEAR = 'TimeToUnfix'

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The open board applies commands', () => {
	test('A command builds a Base with two Crews on the board', async ({ page }) => {
		const outcome = await command(page, JSON.stringify(ACME))
		expect(outcome.ok).toBe(true)
		expect(outcome.created).toHaveLength(3)
		for (const id of outcome.created) await expect(page.getByTestId(`shape-${id}`)).toBeVisible()
		expect((await readShapes(page)).map((s) => s.id)).toEqual(outcome.created)
		await expectDrawnAsDocument(page)
	})

	test('A failed command draws nothing', async ({ page }) => {
		await command(page, { op: 'create', kind: 'base', label: 'Acme' })
		const before = await readDocument(page)
		const drawn = await page.locator('[data-testid^="shape-"]').count()
		const outcome = await command(page, { op: 'create', kind: 'crewPlatfrom', in: 'Acme' })
		expect(outcome.ok).toBe(false)
		expect(outcome.error?.code).toBe('unknownKind')
		expect(await readDocument(page)).toEqual(before)
		await expect(page.locator('[data-testid^="shape-"]')).toHaveCount(drawn)
	})
})

test.describe('A command is one undo step', () => {
	test('A command on the board is undone with the shortcut in one step', async ({ page }) => {
		const outcome = await command(page, ACME)
		expect(outcome.created).toHaveLength(3)
		await undo(page)
		for (const id of outcome.created) await expect(page.getByTestId(`shape-${id}`)).toHaveCount(0)
		expect(await readHistory(page)).toEqual({ undo: 0, redo: 1 })
	})

	test('A command on the board is redone with the shortcut', async ({ page }) => {
		const outcome = await command(page, ACME)
		const after = await readShapes(page)
		await undo(page)
		await expect(page.getByTestId(`shape-${outcome.created[0]}`)).toHaveCount(0)
		await redo(page)
		for (const id of outcome.created) await expect(page.getByTestId(`shape-${id}`)).toBeVisible()
		expect(await readShapes(page)).toEqual(after)
		await expectDrawnAsDocument(page)
	})

	test('A command marks the document as modified', async ({ page }) => {
		expect(await page.title()).toBe(CLEAR)
		await command(page, { op: 'create', kind: 'base', label: 'Acme' })
		await expect(page).toHaveTitle(MODIFIED)
		await undo(page)
		await expect(page).toHaveTitle(CLEAR)
	})
})

test.describe('A failed command changes nothing and says why', () => {
	test('A command is refused while a text is open', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		const box = await page.getByTestId('shape-P').boundingBox()
		if (!box) throw new Error('the Post-it is not drawn')
		await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2)
		await expect.poll(() => editingId(page)).toBe('P')
		const before = await readDocument(page)
		const outcome = await command(page, { op: 'create', kind: 'base', label: 'Acme' })
		expect(outcome.ok).toBe(false)
		expect(outcome.error?.code).toBe('busy')
		expect(await editingId(page)).toBe('P')
		expect(await readDocument(page)).toEqual(before)
	})
})

test.describe('The board resolves the official cards of a command', () => {
	/** A French document holding the Base "Acme". */
	const frenchAcme = {
		language: 'fr',
		shapes: [{ id: 'A', kind: 'base', x: 0, y: 0, w: 416, h: 400, text: 'Acme' }],
	}

	test('A French card is placed in a French document', async ({ page }) => {
		await seed(page, frenchAcme)
		const file = '001-value-stream-crew.png'
		const outcome = await command(page, {
			op: 'create',
			kind: 'card',
			in: 'Acme',
			card: { deck: 'crew-types', file },
		})
		expect(outcome.ok, JSON.stringify(outcome)).toBe(true)
		const id = outcome.created[0] as string
		const card = (await readShapes(page)).find((s) => s.id === id) as Shape
		expect(card.kind).toBe('card')
		expect(card.parent).toBe('A')
		await expect(cardPicture(page, id)).toBeVisible()
		expect(await pixelsOfShape(page, card)).toBe(officialPixels('fr', 'crew-types', file))
		expect(await pixelsOfShape(page, card)).not.toBe(officialPixels('en', 'crew-types', file))
	})

	test('An unknown card is refused by the page', async ({ page }) => {
		await seed(page, frenchAcme)
		const before = await readDocument(page)
		const log = await eventLog(page)
		const outcome = await command(page, {
			op: 'create',
			kind: 'card',
			in: 'Acme',
			card: { deck: 'crew-types', file: '999-nothing.png' },
		})
		expect(outcome.ok).toBe(false)
		expect(outcome.error?.code).toBe('notFound')
		expect(outcome.error?.candidates?.map((c) => c.id)).toContain('001-value-stream-crew.png')
		expect(await readDocument(page)).toEqual(before)
		expect(await eventLog(page)).toEqual(log)
	})
})

test.describe('A text that no page measured is laid out by the page', () => {
	/** Ten lines of text, each long enough to wrap in a Post-it at the smallest font. */
	const TEN_LINES = Array.from(
		{ length: 10 },
		(_, i) =>
			`Line ${i + 1} of a note written without the page, long enough to wrap several times in the box of a Post-it`,
	).join('\n')

	test('A file written without the page opens with its Post-it grown', async ({ page }) => {
		const bytes = buildTtufx({
			document: {
				shapes: [{ id: 'P', kind: 'postIt', x: 100, y: 100, w: 200, h: 200, text: TEN_LINES }],
			},
		})
		const opened = await openFile(page, bytes)
		await expect.poll(async () => (await readShapes(opened))[0]?.h ?? 0).toBeGreaterThan(200)
		expect(await readHistory(opened)).toEqual({ undo: 0, redo: 0 })
		expect(await opened.title()).toBe(CLEAR)
	})

	test('A long text set by a command grows the Post-it in the same step', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100, 200, 200, 'Short')] })
		const before = (await readShapes(page))[0] as Shape
		const outcome = await command(page, { op: 'set', target: 'P', text: TEN_LINES })
		expect(outcome.ok, JSON.stringify(outcome)).toBe(true)
		const grown = (await readShapes(page))[0] as Shape
		expect(grown.h).toBeGreaterThan(200)
		expect(await readHistory(page)).toEqual({ undo: 1, redo: 0 })
		await undo(page)
		const back = (await readShapes(page))[0] as Shape
		expect(back.text).toBe(before.text)
		expect(back.h).toBe(before.h)
	})
})

test.describe('An image is created from its bytes', () => {
	test('An image command is drawn on the board', async ({ page }) => {
		const data = pngOf(40, 20).toString('base64')
		const outcome = await command(page, {
			op: 'create',
			kind: 'image',
			image: { name: 'logo.png', data },
		})
		expect(outcome.ok, JSON.stringify(outcome)).toBe(true)
		const id = outcome.created[0] as string
		await expect(pictureOf(page, id)).toHaveAttribute('data-state', 'loaded')
		await undo(page)
		await expect(page.getByTestId(`shape-${id}`)).toHaveCount(0)
		expect((await readShapes(page)).filter((s) => s.kind === 'image')).toHaveLength(0)
	})
})
test.describe('The open board applies commands', () => {
	test('A workshop board command is drawn and undone in one step', async ({ page }) => {
		const frame = await command(page, { op: 'create', kind: 'frame', label: 'Ideas' })
		expect(frame.ok, JSON.stringify(frame)).toBe(true)
		const frameId = frame.created[0] as string
		const items = ['One', 'Two', 'Three', 'Four', 'Five', 'Six'].map((text) => ({
			kind: 'postIt',
			text,
		}))
		const outcome = await command(page, {
			op: 'createMany',
			in: 'Ideas',
			layout: { type: 'grid', columns: 3 },
			items,
		})
		expect(outcome.ok, JSON.stringify(outcome)).toBe(true)
		expect(outcome.created).toHaveLength(6)
		const placed = await readShapes(page)
		const f = placed.find((s) => s.id === frameId) as Shape
		for (const id of outcome.created) {
			await expect(page.getByTestId(`shape-${id}`)).toBeVisible()
			const s = placed.find((p) => p.id === id) as Shape
			expect(s.x >= f.x && s.y >= f.y && s.x + s.w <= f.x + f.w && s.y + s.h <= f.y + f.h).toBe(
				true,
			)
		}
		await undo(page)
		for (const id of outcome.created) await expect(page.getByTestId(`shape-${id}`)).toHaveCount(0)
		await expect(page.locator(`[data-part="frame"][data-shape="${frameId}"]`)).toHaveCount(1)
		await redo(page)
		for (const id of outcome.created) await expect(page.getByTestId(`shape-${id}`)).toBeVisible()
		expect(await readShapes(page)).toEqual(placed)
	})

	test('A page command is drawn on the board', async ({ page }) => {
		const outcome = await command(page, {
			op: 'createPage',
			name: 'Ideas',
			background: '#fff8e1',
		})
		expect(outcome.ok, JSON.stringify(outcome)).toBe(true)
		await expect(pageControl(page)).toContainText('Ideas')
		await expect.poll(() => boardBackground(page)).toBe('#fff8e1')
	})
})
