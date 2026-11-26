import { expect, test } from '@playwright/test'
import type { Shape } from '../src/core-pkg/board'
import {
	cardPicture,
	editingId,
	eventLog,
	expectDrawnAsDocument,
	officialPixels,
	openEditor,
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
