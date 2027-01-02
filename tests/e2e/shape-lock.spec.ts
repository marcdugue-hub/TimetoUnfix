import { createHash } from 'node:crypto'
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Shape } from '../../apps/editor/src/core-pkg/board'
import {
	applyPatch,
	avatar,
	badge,
	base,
	buildTtufx,
	chooseLanguage,
	click,
	connector,
	cutShortcut,
	drag,
	duplicateShortcut,
	editingId,
	exportAs,
	frame,
	freeText,
	modifier,
	openEditor,
	openFile,
	pasteShortcut,
	patches,
	png200x100,
	postIt,
	readHistory,
	readShape,
	readShapes,
	readTtufx,
	rect,
	redo,
	saveFile,
	seed,
	seedAsset,
	selectedIds,
	setCamera,
	star,
	svgText,
	team,
	toScreen,
	undo,
	watchClipboard,
} from './helpers'

/** The lock shortcut, as the user presses it: Cmd+Shift+L on macOS, Ctrl+Shift+L elsewhere. */
async function lockShortcut(page: Page): Promise<void> {
	await page.keyboard.press(`${await modifier(page)}+Shift+l`)
}

/** True when the element is locked, as the document holds it. */
async function isLocked(page: Page, id: string): Promise<boolean> {
	return (await readShape(page, id)).locked === true
}

/** The shape, locked. */
function locked(shape: Shape): Shape {
	return { ...shape, locked: true }
}

/** The number of steps undo can take back. */
async function steps(page: Page): Promise<number> {
	return (await readHistory(page)).undo
}

/** The place of an element. */
async function placeOf(page: Page, id: string): Promise<{ x: number; y: number }> {
	const s = await readShape(page, id)
	return { x: s.x, y: s.y }
}

/** The padlock drawn on an element. */
const padlock = (page: Page, id: string) => page.getByTestId(`lock-${id}`)

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('The selection is locked and unlocked with one command', () => {
	test('The shortcut locks the selected Post-it', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
		expect(await selectedIds(page)).toEqual(['P'])
		await lockShortcut(page)
		await expect.poll(() => isLocked(page, 'P')).toBe(true)
		expect(await selectedIds(page)).toEqual(['P'])
		await expect(padlock(page, 'P')).toBeVisible()
	})

	test('The shortcut unlocks a locked selection', async ({ page }) => {
		await seed(page, { shapes: [{ ...postIt('P', 100, 100), locked: true }] })
		await click(page, { x: 200, y: 200 })
		expect(await selectedIds(page)).toEqual(['P'])
		await expect(padlock(page, 'P')).toBeVisible()
		await lockShortcut(page)
		await expect.poll(() => isLocked(page, 'P')).toBe(false)
		await expect(padlock(page, 'P')).toHaveCount(0)
	})

	test('A mixed selection is locked whole', async ({ page }) => {
		await seed(page, {
			shapes: [{ ...postIt('P', 100, 100), locked: true }, freeText('T', 500, 100)],
		})
		await click(page, { x: 200, y: 200 })
		await click(page, { x: 550, y: 110 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['P', 'T'])
		await lockShortcut(page)
		await expect.poll(() => isLocked(page, 'T')).toBe(true)
		expect(await isLocked(page, 'P')).toBe(true)
	})

	test('The shortcut does nothing with no selection', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		const before = (await readHistory(page)).undo
		await lockShortcut(page)
		await click(page, { x: 200, y: 200 })
		expect(await isLocked(page, 'P')).toBe(false)
		expect((await readHistory(page)).undo).toBe(before)
		await expect(padlock(page, 'P')).toHaveCount(0)
	})
})

test.describe('The selection is locked and unlocked with one command', () => {
	test('A connector and a frame are locked from the context menu', async ({ page }) => {
		await seed(page, {
			shapes: [
				frame({ id: 'F', x: 100, y: 100, w: 640, h: 360 }),
				connector('K', { x: 900, y: 100 }, { x: 1100, y: 300 }, 'straight'),
			],
		})
		await click(page, { x: 100, y: 250 })
		await click(page, { x: 1000, y: 200 }, { shift: true })
		expect([...(await selectedIds(page))].sort()).toEqual(['F', 'K'])
		const at = await toScreen(page, { x: 100, y: 250 })
		await page.mouse.click(at.x, at.y, { button: 'right' })
		await page.getByTestId('context-menu-lock').click()
		await expect.poll(() => isLocked(page, 'F')).toBe(true)
		expect(await isLocked(page, 'K')).toBe(true)
		await expect(page.getByTestId('context-menu')).toHaveCount(0)
	})
})

test.describe('A locked element is selected but not changed', () => {
	test('A drag on a locked Post-it moves nothing', async ({ page }) => {
		await seed(page, { shapes: [locked(postIt('P', 100, 100))] })
		const before = await steps(page)
		await drag(page, { x: 200, y: 200 }, { x: 300, y: 200 })
		expect(await selectedIds(page)).toEqual(['P'])
		expect(await placeOf(page, 'P')).toEqual({ x: 100, y: 100 })
		expect(await steps(page)).toBe(before)
	})

	test('A drag of a mixed selection moves the unlocked elements only', async ({ page }) => {
		await seed(page, { shapes: [locked(postIt('P', 100, 100)), postIt('Q', 500, 100)] })
		await click(page, { x: 200, y: 200 })
		await click(page, { x: 600, y: 200 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['P', 'Q'])
		await drag(page, { x: 600, y: 200 }, { x: 700, y: 200 })
		expect(await placeOf(page, 'Q')).toEqual({ x: 600, y: 100 })
		expect(await placeOf(page, 'P')).toEqual({ x: 100, y: 100 })
		expect(await selectedIds(page)).toEqual(['P', 'Q'])
	})

	test('A locked shape has no handle', async ({ page }) => {
		const crew: Shape = { id: 'C', kind: 'crewCapability', x: 100, y: 100, w: 136, h: 128 }
		await seed(page, { shapes: [locked(crew)] })
		await click(page, { x: 168, y: 164 })
		expect(await selectedIds(page)).toEqual(['C'])
		await expect(page.getByTestId('selection-C')).toBeVisible()
		await expect(page.getByTestId('handle-br')).toHaveCount(0)
		await expect(page.getByTestId('rotate-handle')).toHaveCount(0)
		await drag(page, { x: 236, y: 228 }, { x: 336, y: 328 })
		const c = await readShape(page, 'C')
		expect([c.x, c.y, c.w, c.h]).toEqual([100, 100, 136, 128])
	})

	test('A double press opens no text of a locked Post-it', async ({ page }) => {
		await seed(page, { shapes: [locked(postIt('P', 100, 100, 200, 200, 'Plan'))] })
		const at = await toScreen(page, { x: 200, y: 200 })
		await page.mouse.dblclick(at.x, at.y)
		await page.keyboard.type('x')
		expect(await editingId(page)).toBeNull()
		expect((await readShape(page, 'P')).text).toBe('Plan')
	})

	test('Delete leaves a locked element', async ({ page }) => {
		await seed(page, { shapes: [locked(postIt('P', 100, 100)), freeText('T', 500, 100)] })
		await click(page, { x: 200, y: 200 })
		await click(page, { x: 550, y: 110 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['P', 'T'])
		await page.keyboard.press('Delete')
		await expect.poll(async () => (await readShapes(page)).map((s) => s.id)).toEqual(['P'])
		expect(await selectedIds(page)).toEqual(['P'])
	})

	test('The arrow keys leave a locked element', async ({ page }) => {
		await seed(page, { shapes: [locked(postIt('P', 100, 100))] })
		await click(page, { x: 200, y: 200 })
		const before = await steps(page)
		await page.keyboard.press('ArrowRight')
		expect(await placeOf(page, 'P')).toEqual({ x: 100, y: 100 })
		expect(await steps(page)).toBe(before)
	})

	test('A locked member stays when its Base moves', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'B', kind: 'base', x: 100, y: 100, w: 600, h: 500 },
				locked({ id: 'G', kind: 'crewGovernance', parent: 'B', x: 200, y: 200, w: 200, h: 44 }),
			],
		})
		await drag(page, { x: 600, y: 500 }, { x: 700, y: 500 })
		expect(await placeOf(page, 'B')).toEqual({ x: 200, y: 100 })
		expect(await placeOf(page, 'G')).toEqual({ x: 200, y: 200 })
	})

	test('A locked element keeps its place in the paint order', async ({ page }) => {
		await seed(page, {
			shapes: [
				locked(postIt('P', 100, 100)),
				{ id: 'I', kind: 'image', x: 200, y: 200, w: 200, h: 200 },
			],
		})
		await click(page, { x: 150, y: 150 })
		expect(await selectedIds(page)).toEqual(['P'])
		const before = await steps(page)
		await page.keyboard.press(']')
		expect((await readShapes(page)).map((s) => s.id)).toEqual(['P', 'I'])
		expect(await steps(page)).toBe(before)
	})
})

/** The buttons of the shape toolbar, by their test ids, in order. */
async function shapeToolbarButtons(page: Page): Promise<(string | null)[]> {
	return page
		.getByTestId('shape-toolbar')
		.locator('button')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
}

test.describe('The shape toolbar holds the lock button', () => {
	test('The lock button locks the Crew', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewPlatform', x: 300, y: 300, w: 452, h: 44 }],
		})
		await click(page, { x: 400, y: 322 })
		const lock = page.getByTestId('lock-button')
		await expect(lock).toHaveAccessibleName('Lock')
		await lock.click()
		await expect.poll(() => isLocked(page, 'C')).toBe(true)
		expect(await selectedIds(page)).toEqual(['C'])
		await expect(padlock(page, 'C')).toBeVisible()
		await expect(page.getByTestId('shape-toolbar')).toHaveCount(0)
		await expect(lockBar(page)).toBeVisible()
		expect(await barButtons(page, 'lock-toolbar')).toEqual(['lock-button'])
		await expect(lock).toHaveAccessibleName('Unlock')
	})

	test('The unlock button gives the whole toolbar back', async ({ page }) => {
		await seed(page, {
			shapes: [locked({ id: 'T', kind: 'turfTeamOfTeams', x: 300, y: 200, w: 393, h: 112 })],
		})
		await click(page, { x: 400, y: 256 })
		expect(await selectedIds(page)).toEqual(['T'])
		const lock = lockBar(page).getByTestId('lock-button')
		await expect(lock).toHaveAccessibleName('Unlock')
		await expect(page.getByTestId('shape-toolbar')).toHaveCount(0)
		await lock.click()
		await expect.poll(() => isLocked(page, 'T')).toBe(false)
		await expect(lockBar(page)).toHaveCount(0)
		await expect(page.getByTestId('lock-button')).toHaveAccessibleName('Lock')
		expect(await shapeToolbarButtons(page)).toEqual([
			'turf-kind-turfTeamOfTeams',
			'turf-kind-turfHouse',
			'turf-kind-turfProductArea',
			'turf-kind-turfBusinessUnit',
			'shape-icon-color',
			'text-font',
			'text-color',
			'text-size-minus',
			'text-size-plus',
			'text-size-auto',
			'lock-button',
		])
	})
})

test.describe('A locked selection shows the lock bar alone', () => {
	test('A locked Post-it shows the Unlock button alone', async ({ page }) => {
		await seed(page, { shapes: [locked(postIt('P', 100, 100))] })
		await click(page, { x: 200, y: 200 })
		expect(await selectedIds(page)).toEqual(['P'])
		await expect(page.getByTestId('selection-P')).toBeVisible()
		await expect(lockBar(page)).toBeVisible()
		await expect(page.getByTestId('post-it-toolbar')).toHaveCount(0)
		expect(await barButtons(page, 'lock-toolbar')).toEqual(['lock-button'])
		await expect(lockButton(page)).toHaveAccessibleName('Unlock')
		await expect(lockBar(page)).toHaveAttribute('role', 'toolbar')
		await expect(lockBar(page)).toHaveAccessibleName('Lock')
		const bar = await lockBar(page).boundingBox()
		const top = await toScreen(page, { x: 100, y: 100 })
		expect((bar?.y ?? 0) + (bar?.height ?? 0)).toBeLessThanOrEqual(top.y - 12 + 1)
	})

	test('The Unlock button gives the Post-it toolbar back', async ({ page }) => {
		await seed(page, { shapes: [locked(postIt('P', 100, 100))] })
		await click(page, { x: 200, y: 200 })
		await lockBar(page).getByTestId('lock-button').click()
		await expect.poll(() => isLocked(page, 'P')).toBe(false)
		expect(await selectedIds(page)).toEqual(['P'])
		await expect(padlock(page, 'P')).toHaveCount(0)
		await expect(lockBar(page)).toHaveCount(0)
		await expect(page.getByTestId('post-it-toolbar')).toBeVisible()
		expect((await barButtons(page, 'post-it-toolbar')).at(-1)).toBe('lock-button')
		await expect(lockButton(page)).toHaveAccessibleName('Lock')
	})

	test('Two locked connectors show the lock bar', async ({ page }) => {
		await seed(page, {
			shapes: [
				locked(connector('K', { x: 300, y: 300 }, { x: 500, y: 500 }, 'straight')),
				locked(connector('J', { x: 700, y: 300 }, { x: 900, y: 500 }, 'straight')),
			],
		})
		await click(page, { x: 400, y: 400 })
		await click(page, { x: 800, y: 400 }, { shift: true })
		expect([...(await selectedIds(page))].sort()).toEqual(['J', 'K'])
		await expect(lockBar(page)).toBeVisible()
		await expect(page.getByTestId('connector-style-toolbar')).toHaveCount(0)
		expect(await barButtons(page, 'lock-toolbar')).toEqual(['lock-button'])
		await expect(lockButton(page)).toHaveAccessibleName('Unlock')
		const palette = page.getByTestId('composition-palette')
		await expect(palette).toBeVisible()
		const a = await lockBar(page).boundingBox()
		const b = await palette.boundingBox()
		if (!a || !b) throw new Error('a bar is not drawn')
		const apart =
			a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y
		expect(apart).toBe(true)
	})
})

test.describe('A locked element shows a padlock', () => {
	test('The padlock follows the element and the zoom', async ({ page }) => {
		await seed(page, {
			shapes: [locked({ id: 'B', kind: 'base', x: 100, y: 100, w: 400, h: 300 })],
		})
		await setCamera(page, { x: 0, y: 0, zoom: 2 })
		const box = await padlock(page, 'B').boundingBox()
		const corner = await toScreen(page, { x: 500, y: 100 })
		expect(box).not.toBeNull()
		expect(Math.abs((box?.width ?? 0) - 16)).toBeLessThanOrEqual(0.5)
		expect(Math.abs((box?.height ?? 0) - 16)).toBeLessThanOrEqual(0.5)
		expect(Math.abs((box?.x ?? 0) + (box?.width ?? 0) - corner.x)).toBeLessThanOrEqual(1)
		expect(Math.abs((box?.y ?? 0) - corner.y)).toBeLessThanOrEqual(1)
		await expect(padlock(page, 'B')).toHaveAttribute('aria-label', 'Locked')
	})

	test('The padlock is not exported', async ({ page }) => {
		await seed(page, { shapes: [locked(postIt('P', 100, 100, 200, 200, 'Plan'))] })
		await expect(padlock(page, 'P')).toBeVisible()
		const text = svgText(await exportAs(page, { format: 'svg' }))
		expect(text).toContain('Plan')
		expect(text).not.toContain('lock-P')
		expect(text).not.toContain('lucide-lock')
		expect(text).not.toContain('M7 11V7a5 5 0 0 1 10 0v4')
	})
})

test.describe('Copies of a locked element are unlocked', () => {
	test('A duplicate of a locked Post-it is unlocked', async ({ page }) => {
		await seed(page, { shapes: [locked(postIt('P', 100, 100))] })
		await click(page, { x: 200, y: 200 })
		await duplicateShortcut(page)
		await expect.poll(async () => (await readShapes(page)).length).toBe(2)
		const [copy] = await selectedIds(page)
		expect(copy).not.toBe('P')
		expect(await isLocked(page, copy ?? '')).toBe(false)
		expect(await isLocked(page, 'P')).toBe(true)
		expect(await placeOf(page, 'P')).toEqual({ x: 100, y: 100 })
	})

	test('A cut leaves the locked element in place', async ({ page }) => {
		await watchClipboard(page)
		await seed(page, { shapes: [locked(postIt('P', 100, 100)), postIt('Q', 500, 100)] })
		await click(page, { x: 200, y: 200 })
		await click(page, { x: 600, y: 200 }, { shift: true })
		await cutShortcut(page)
		await expect.poll(async () => (await readShapes(page)).map((s) => s.id)).toEqual(['P'])
		const s = await toScreen(page, { x: 600, y: 700 })
		await page.mouse.move(s.x, s.y)
		await pasteShortcut(page)
		await expect.poll(async () => (await readShapes(page)).length).toBe(3)
		expect(await placeOf(page, 'P')).toEqual({ x: 100, y: 100 })
		expect(await isLocked(page, 'P')).toBe(true)
		const pasted = (await readShapes(page)).filter((shape) => shape.id !== 'P')
		expect(pasted.map((shape) => shape.locked === true)).toEqual([false, false])
	})
})

test.describe('Locking and unlocking are undo steps', () => {
	test('Undo unlocks and redo locks again', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
		await lockShortcut(page)
		await expect.poll(() => isLocked(page, 'P')).toBe(true)
		await undo(page)
		await expect.poll(() => isLocked(page, 'P')).toBe(false)
		await expect(padlock(page, 'P')).toHaveCount(0)
		await redo(page)
		await expect.poll(() => isLocked(page, 'P')).toBe(true)
		await expect(padlock(page, 'P')).toBeVisible()
		await undo(page)
		await drag(page, { x: 200, y: 200 }, { x: 300, y: 200 })
		expect(await placeOf(page, 'P')).toEqual({ x: 200, y: 100 })
	})

	test('Undo goes back past a lock', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 100, 100)] })
		await drag(page, { x: 200, y: 200 }, { x: 300, y: 200 })
		expect(await placeOf(page, 'P')).toEqual({ x: 200, y: 100 })
		await lockShortcut(page)
		await expect.poll(() => isLocked(page, 'P')).toBe(true)
		await undo(page)
		await undo(page)
		await expect.poll(() => isLocked(page, 'P')).toBe(false)
		expect(await placeOf(page, 'P')).toEqual({ x: 100, y: 100 })
	})

	test('An unlock from the lock bar is undone and redone', async ({ page }) => {
		await seed(page, { shapes: [locked(postIt('P', 100, 100))] })
		await click(page, { x: 200, y: 200 })
		await lockBar(page).getByTestId('lock-button').click()
		await expect.poll(() => isLocked(page, 'P')).toBe(false)
		await undo(page)
		await expect.poll(() => isLocked(page, 'P')).toBe(true)
		await expect(lockBar(page)).toBeVisible()
		await expect(lockButton(page)).toHaveAccessibleName('Unlock')
		await expect(page.getByTestId('post-it-toolbar')).toHaveCount(0)
		await redo(page)
		await expect.poll(() => isLocked(page, 'P')).toBe(false)
		await expect(lockBar(page)).toHaveCount(0)
		await expect(page.getByTestId('post-it-toolbar')).toBeVisible()
	})

	test('The lock step gives a patch with the field', async ({ page }) => {
		const other = await page.context().newPage()
		await openEditor(other)
		for (const p of [page, other]) await seed(p, { shapes: [postIt('P', 100, 100)] })
		await click(page, { x: 200, y: 200 })
		await lockShortcut(page)
		await expect.poll(() => isLocked(page, 'P')).toBe(true)
		const sent = await patches(page)
		expect(sent).toHaveLength(1)
		const locked = await readShape(page, 'P')
		expect(sent[0]?.ops).toEqual([{ op: 'put', page: 'page-0', shape: locked }])
		expect(locked.locked).toBe(true)
		for (const [i, patch] of sent.entries()) await applyPatch(other, patch, i + 1)
		expect(await isLocked(other, 'P')).toBe(true)
		await expect(padlock(other, 'P')).toBeVisible()
	})
})

test.describe('The lock of an element travels in the file', () => {
	test('A lock survives a save and an open', async ({ page }) => {
		await seed(page, {
			shapes: [
				locked(postIt('P', 100, 100)),
				locked(connector('K', { x: 900, y: 100 }, { x: 1100, y: 300 }, 'straight')),
				locked(frame({ id: 'F', x: 100, y: 500, w: 640, h: 360 })),
				freeText('T', 500, 100, { text: 'Plan' }),
			],
		})
		const saved = await saveFile(page)
		const written = readTtufx(saved.bytes).document
		const lockedIn = (doc: typeof written) =>
			(doc.pages?.[0]?.shapes ?? doc.shapes).filter((s) => s.locked).map((s) => s.id)
		expect(lockedIn(written).sort()).toEqual(['F', 'K', 'P'])
		const opened = await openFile(page, saved.bytes)
		for (const id of ['P', 'K', 'F']) {
			expect(await isLocked(opened, id), id).toBe(true)
			await expect(padlock(opened, id)).toBeVisible()
		}
		expect(await isLocked(opened, 'T')).toBe(false)
		await expect(padlock(opened, 'T')).toHaveCount(0)
	})

	test('An older file opens unlocked', async ({ page }) => {
		const file = buildTtufx({
			document: {
				shapes: [
					{ id: 'B', kind: 'base', x: 700, y: 400, w: 400, h: 300 },
					postIt('P', 100, 100),
					connector('K', { x: 400, y: 100 }, { x: 600, y: 300 }, 'straight'),
				],
			},
		})
		const opened = await openFile(page, file)
		for (const s of await readShapes(opened)) expect(s.locked, s.id).toBeUndefined()
		await expect(opened.getByTestId('lock-layer').locator('*')).toHaveCount(0)
		await drag(opened, { x: 200, y: 200 }, { x: 300, y: 200 })
		expect(await placeOf(opened, 'P')).toEqual({ x: 200, y: 100 })
	})
})

test.describe('The lock is named in both languages', () => {
	test('The lock is named in French', async ({ page }) => {
		await seed(page, { shapes: [locked(postIt('P', 100, 100))] })
		await chooseLanguage(page, 'fr')
		await expect(padlock(page, 'P')).toHaveAttribute('aria-label', 'Verrouillé')
		await click(page, { x: 200, y: 200 })
		const at = await toScreen(page, { x: 200, y: 200 })
		await page.mouse.click(at.x, at.y, { button: 'right' })
		const menu = page.getByTestId('context-menu')
		// The ninth item, after Mettre à l'arrière-plan (change `board-context-menu`).
		await expect(menu.getByRole('menuitem').nth(7)).toContainText("Mettre à l'arrière-plan")
		await expect(menu.getByRole('menuitem').nth(8)).toContainText('Déverrouiller')
		await expect(padlock(page, 'P')).toHaveAttribute('aria-label', 'Verrouillé')
	})

	test('The lock is named in English', async ({ page }) => {
		await seed(page, {
			shapes: [{ id: 'C', kind: 'crewPlatform', x: 300, y: 300, w: 452, h: 44 }],
		})
		await click(page, { x: 400, y: 322 })
		const lock = page.getByTestId('lock-button')
		await expect(lock).toHaveAccessibleName('Lock')
		await lock.click()
		await expect(lock).toHaveAccessibleName('Unlock')
		await expect(padlock(page, 'C')).toHaveAttribute('aria-label', 'Locked')
	})
})

/** The lock button of the bars (change `lock-button-placement`), one test id for every bar. */
const lockButton = (page: Page) => page.getByTestId('lock-button')

/** The lock bar of a locked selection or of an element with no formatting bar. */
const lockBar = (page: Page) => page.getByTestId('lock-toolbar')

/** The test ids of the buttons of a bar, in order. */
async function barButtons(page: Page, bar: string): Promise<(string | null)[]> {
	return page
		.getByTestId(bar)
		.locator('button')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
}

/** True when the element just before the lock button is a divider of its bar. */
async function dividerBeforeLock(page: Page): Promise<boolean> {
	return lockButton(page).evaluate((n) => {
		const before = n.previousElementSibling
		return before?.tagName === 'SPAN' && before.getAttribute('aria-hidden') === 'true'
	})
}

test.describe('Every formatting bar ends with the lock button', () => {
	test('The lock button of the Post-it toolbar locks the Post-it', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300)] })
		await click(page, { x: 400, y: 400 })
		await page.getByTestId('post-it-toolbar').getByTestId('lock-button').click()
		await expect.poll(() => isLocked(page, 'P')).toBe(true)
		expect(await selectedIds(page)).toEqual(['P'])
		await expect(padlock(page, 'P')).toBeVisible()
		await expect(page.getByTestId('post-it-toolbar')).toHaveCount(0)
		expect(await barButtons(page, 'lock-toolbar')).toEqual(['lock-button'])
		await expect(lockButton(page)).toHaveAccessibleName('Unlock')
	})

	test('Every formatting bar holds the lock button last', async ({ page }) => {
		const cases: { shape: Shape; at: { x: number; y: number }; bar: string }[] = [
			{ shape: base('B', 300, 300, 400, 300), at: { x: 500, y: 450 }, bar: 'base-toolbar' },
			{ shape: postIt('P', 300, 300), at: { x: 400, y: 400 }, bar: 'post-it-toolbar' },
			{
				shape: freeText('T', 300, 300, { text: 'Plan' }),
				at: { x: 320, y: 310 },
				bar: 'post-it-toolbar',
			},
			{
				shape: { id: 'C', kind: 'crewPlatform', x: 300, y: 300, w: 452, h: 44 },
				at: { x: 400, y: 322 },
				bar: 'shape-toolbar',
			},
			{ shape: rect('R', 300, 300), at: { x: 380, y: 350 }, bar: 'shape-style-toolbar' },
			{
				shape: connector('K', { x: 300, y: 300 }, { x: 500, y: 500 }, 'straight'),
				at: { x: 400, y: 400 },
				bar: 'connector-style-toolbar',
			},
			{
				shape: frame({ id: 'F', x: 300, y: 200, w: 640, h: 360 }),
				at: { x: 300, y: 350 },
				bar: 'frame-toolbar',
			},
			{ shape: avatar('A', 300, 300), at: { x: 320, y: 320 }, bar: 'avatar-toolbar' },
			{
				shape: star('S', 'starMaintenance', 300, 300),
				at: { x: 314, y: 314 },
				bar: 'star-toolbar',
			},
			{ shape: badge('L', 300, 300), at: { x: 314, y: 314 }, bar: 'badge-toolbar' },
			{
				shape: team('M', 'teamSteady', 300, 300),
				at: { x: 328, y: 314 },
				bar: 'team-toolbar',
			},
		]
		for (const { shape, at, bar } of cases) {
			await seed(page, { shapes: [shape] })
			await click(page, at)
			expect(await selectedIds(page), shape.id).toEqual([shape.id])
			await expect(page.getByTestId(bar), bar).toBeVisible()
			expect((await barButtons(page, bar)).at(-1), bar).toBe('lock-button')
			await expect(lockButton(page), bar).toHaveCount(1)
			await expect(lockButton(page), bar).toHaveAccessibleName('Lock')
			expect(await dividerBeforeLock(page), bar).toBe(true)
		}
	})

	test('The lock button of the connector style bar locks every selected connector', async ({
		page,
	}) => {
		await seed(page, {
			shapes: [
				connector('K', { x: 300, y: 300 }, { x: 500, y: 500 }, 'straight'),
				connector('J', { x: 700, y: 300 }, { x: 900, y: 500 }, 'straight'),
			],
		})
		await click(page, { x: 400, y: 400 })
		await click(page, { x: 800, y: 400 }, { shift: true })
		expect([...(await selectedIds(page))].sort()).toEqual(['J', 'K'])
		await page.getByTestId('connector-style-toolbar').getByTestId('lock-button').click()
		await expect.poll(() => isLocked(page, 'K')).toBe(true)
		expect(await isLocked(page, 'J')).toBe(true)
		expect([...(await selectedIds(page))].sort()).toEqual(['J', 'K'])
	})

	test('The open text shows no lock button', async ({ page }) => {
		await seed(page, { shapes: [postIt('P', 300, 300)] })
		const at = await toScreen(page, { x: 400, y: 400 })
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('P')
		await expect(page.getByTestId('text-toolbar')).toBeVisible()
		await expect(lockButton(page)).toHaveCount(0)
	})

	test('The lock button is operated with the keyboard', async ({ page }) => {
		await seed(page, { shapes: [base('B', 300, 300, 400, 300)] })
		await click(page, { x: 500, y: 450 })
		expect(await selectedIds(page)).toEqual(['B'])
		const lock = page.getByTestId('base-toolbar').getByTestId('lock-button')
		await expect(lock).toBeVisible()
		await page.getByTestId('base-toolbar').locator('button').first().focus()
		for (let i = 0; i < 40; i++) {
			if (await lock.evaluate((n) => n === document.activeElement)) break
			await page.keyboard.press('Tab')
		}
		await expect(lock).toBeFocused()
		await page.keyboard.press('Enter')
		await expect.poll(() => isLocked(page, 'B')).toBe(true)
	})
})

/** Seeds the document, then the picture its images and cards show (the asset id is its sha256). */
async function seedWithPicture(page: Page, shapes: (asset: string) => Shape[]): Promise<void> {
	const bytes = Uint8Array.from(png200x100().buffer)
	const asset = createHash('sha256').update(bytes).digest('hex')
	await seed(page, { shapes: shapes(asset) })
	await seedAsset(page, 'image/png', bytes)
}

/** An imported image of 200 by 100 showing the asset. */
function image(id: string, x: number, y: number, asset: string): Shape {
	return { id, kind: 'image', x, y, w: 200, h: 100, asset }
}

test.describe('One element with no formatting bar shows the lock bar', () => {
	test('An image shows the lock bar', async ({ page }) => {
		await seedWithPicture(page, (asset) => [image('I', 300, 300, asset)])
		await click(page, { x: 400, y: 350 })
		expect(await selectedIds(page)).toEqual(['I'])
		await expect(lockBar(page)).toBeVisible()
		expect(await barButtons(page, 'lock-toolbar')).toEqual(['lock-button'])
		await expect(lockButton(page)).toHaveAccessibleName('Lock')
		const bar = await lockBar(page).boundingBox()
		const top = await toScreen(page, { x: 300, y: 300 })
		expect((bar?.y ?? 0) + (bar?.height ?? 0)).toBeLessThanOrEqual(top.y - 12 + 1)
	})

	test('The lock bar locks the image', async ({ page }) => {
		await seedWithPicture(page, (asset) => [image('I', 300, 300, asset)])
		await click(page, { x: 400, y: 350 })
		await lockBar(page).getByTestId('lock-button').click()
		await expect.poll(() => isLocked(page, 'I')).toBe(true)
		expect(await selectedIds(page)).toEqual(['I'])
		await expect(padlock(page, 'I')).toBeVisible()
		expect(await barButtons(page, 'lock-toolbar')).toEqual(['lock-button'])
		await expect(lockButton(page)).toHaveAccessibleName('Unlock')
	})

	test('A card and the legend show the lock bar', async ({ page }) => {
		await seedWithPicture(page, (asset) => [
			{ id: 'D', kind: 'card', x: 300, y: 300, w: 200, h: 214, asset },
			{ id: 'L', kind: 'legend', x: 700, y: 300, w: 300, h: 84 },
		])
		await click(page, { x: 400, y: 400 })
		expect(await selectedIds(page)).toEqual(['D'])
		await expect(lockBar(page)).toBeVisible()
		expect(await barButtons(page, 'lock-toolbar')).toEqual(['lock-button'])
		await expect(lockButton(page)).toHaveAccessibleName('Lock')
		await click(page, { x: 850, y: 340 })
		expect(await selectedIds(page)).toEqual(['L'])
		await expect(lockBar(page)).toBeVisible()
		expect(await barButtons(page, 'lock-toolbar')).toEqual(['lock-button'])
		await expect(lockButton(page)).toHaveAccessibleName('Lock')
	})

	test('Two unlocked images show no lock bar', async ({ page }) => {
		await seedWithPicture(page, (asset) => [
			image('I', 300, 300, asset),
			image('J', 700, 300, asset),
		])
		await click(page, { x: 400, y: 350 })
		await expect(lockBar(page)).toBeVisible()
		await click(page, { x: 800, y: 350 }, { shift: true })
		expect(await selectedIds(page)).toEqual(['I', 'J'])
		await expect(page.getByTestId('composition-palette')).toBeVisible()
		await expect(lockBar(page)).toHaveCount(0)
		await expect(lockButton(page)).toHaveCount(0)
	})
})

test.describe('Locking and unlocking are undo steps', () => {
	test('A lock from a bar of each family is undone and redone', async ({ page }) => {
		const cases: {
			shapes: (asset: string) => Shape[]
			id: string
			at: { x: number; y: number }
			bar: string
		}[] = [
			{
				shapes: () => [base('B', 300, 300, 400, 300)],
				id: 'B',
				at: { x: 500, y: 450 },
				bar: 'base-toolbar',
			},
			{
				shapes: () => [{ id: 'C', kind: 'crewPlatform', x: 300, y: 300, w: 452, h: 44 }],
				id: 'C',
				at: { x: 400, y: 322 },
				bar: 'shape-toolbar',
			},
			{
				shapes: () => [postIt('P', 300, 300)],
				id: 'P',
				at: { x: 400, y: 400 },
				bar: 'post-it-toolbar',
			},
			{
				shapes: () => [connector('K', { x: 300, y: 300 }, { x: 500, y: 500 }, 'straight')],
				id: 'K',
				at: { x: 400, y: 400 },
				bar: 'connector-style-toolbar',
			},
			{
				shapes: () => [frame({ id: 'F', x: 300, y: 200, w: 640, h: 360 })],
				id: 'F',
				at: { x: 300, y: 350 },
				bar: 'frame-toolbar',
			},
			{
				shapes: () => [star('S', 'starMaintenance', 300, 300)],
				id: 'S',
				at: { x: 314, y: 314 },
				bar: 'star-toolbar',
			},
			{
				shapes: (asset) => [image('I', 300, 300, asset)],
				id: 'I',
				at: { x: 400, y: 350 },
				bar: 'lock-toolbar',
			},
		]
		for (const { shapes, id, at, bar } of cases) {
			await seedWithPicture(page, shapes)
			await click(page, at)
			expect(await selectedIds(page), id).toEqual([id])
			await page.getByTestId(bar).getByTestId('lock-button').click()
			await expect.poll(() => isLocked(page, id), id).toBe(true)
			await undo(page)
			await expect.poll(() => isLocked(page, id), id).toBe(false)
			await expect(page.getByTestId(bar), id).toBeVisible()
			await expect(page.getByTestId(bar).getByTestId('lock-button'), id).toHaveAccessibleName(
				'Lock',
			)
			await redo(page)
			await expect.poll(() => isLocked(page, id), id).toBe(true)
			await expect(lockBar(page), id).toBeVisible()
			await expect(lockButton(page), id).toHaveAccessibleName('Unlock')
			if (bar !== 'lock-toolbar') await expect(page.getByTestId(bar), id).toHaveCount(0)
			expect(await selectedIds(page), id).toEqual([id])
		}
	})
})
