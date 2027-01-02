import { join } from 'node:path'
import {
	applyProperties,
	base,
	manifestOf,
	openProperties,
	propertiesTitle,
	readDocument,
	readHistory,
	readShape,
	readShapes,
	setProperties,
} from '../e2e/helpers'
import { launch } from './helpers/app'
import {
	closeWindow,
	expect,
	openThrough,
	press,
	settle,
	test,
	titleOf,
	writeDoc,
} from './helpers/session'

const PLAN = { shapes: [base('A', 100, 100), base('B', 500, 100)] }
/** A file whose manifest names the title of the document. */
const NAMED = { manifest: manifestOf({ title: 'Plan 2027' }), document: PLAN }

test.describe('Windows are real windows that know their file', () => {
	test('Open gives a real window', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const opened = await openThrough(s, s.page, plan)
		expect(s.app.windows()).toHaveLength(2)
		expect((await readShapes(opened)).map((x) => x.id)).toEqual(['A', 'B'])
		// The window that asked is unchanged.
		expect(await readShapes(s.page)).toEqual([])
	})

	test('A window is never blocked', async ({ start }) => {
		test.setTimeout(90_000)
		const s = await start()
		// Ten different files: a file another window holds is no longer opened again (spec
		// `desktop-shell`, "A file is open in at most one window"). The point of the scenario is
		// unchanged — the desktop host never blocks a window, unlike a browser's popup blocker.
		for (let n = 0; n < 10; n++) {
			const plan = await writeDoc(s.dialogs.dir, `plan-${n}.ttufx`, { document: PLAN })
			const opened = await openThrough(s, s.page, plan)
			expect((await readShapes(opened)).map((x) => x.id)).toEqual(['A', 'B'])
		}
		expect(s.app.windows()).toHaveLength(11)
		await expect(s.page.getByRole('alert')).toHaveCount(0)
	})

	test('A window opened without a document starts blank', async ({ start }) => {
		const s = await start()
		expect(await readShapes(s.page)).toEqual([])
		expect(await titleOf(s.app, s.page)).toBe('TimeToUnfix')
		expect(s.app.windows()).toHaveLength(1)
	})

	test('A window opened without a document starts on the starting board', async () => {
		// The start the user gets: no test hook, so the board is asserted from what it draws.
		const desktop = await launch({ hook: false })
		try {
			const board = desktop.page.getByTestId('board')
			await expect(board).toBeVisible()
			await expect(desktop.page.locator('[data-shape-id]')).toHaveCount(1)
			const kinds = await desktop.page
				.locator('[data-shape-id]')
				.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-kind')))
			expect(kinds).toEqual(['baseStronglyAligned'])
			expect(await titleOf(desktop.app, desktop.page)).toBe('TimeToUnfix')
			expect(desktop.app.windows()).toHaveLength(1)
		} finally {
			await desktop.app.close().catch(() => undefined)
		}
	})

	test('The title names the file', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const opened = await openThrough(s, s.page, plan)
		expect(await titleOf(s.app, opened)).toBe('plan.ttufx - TimeToUnfix')
		// The window that asked keeps the name of the application.
		expect(await titleOf(s.app, s.page)).toBe('TimeToUnfix')
		await s.dialogs.answerSave(join(s.dialogs.dir, 'other.ttufx'))
		await press(opened, 'saveAs')
		await expect.poll(() => titleOf(s.app, opened)).toBe('other.ttufx - TimeToUnfix')
	})
})

test.describe('Opening a document in a new window', () => {
	test('Desktop: Open shows the native dialog and a real window', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		let chooser = 0
		s.page.on('filechooser', () => chooser++)
		const opened = await openThrough(s, s.page, plan)
		expect(await s.dialogs.counts()).toEqual({ open: 1, save: 0 })
		expect(s.app.windows()).toHaveLength(2)
		expect((await readShape(opened, 'B')).x).toBe(500)
		expect(chooser).toBe(0)
	})

	test('Desktop: A refused file opens no window', async ({ start }) => {
		const s = await start()
		const bad = await writeDoc(s.dialogs.dir, 'bad.ttufx', { document: 'this is not json' })
		await s.dialogs.answerOpen(bad)
		await press(s.page, 'open')
		await expect(s.page.getByRole('alert')).toHaveText('This file is not a valid document.')
		await settle(s.page)
		expect(s.app.windows()).toHaveLength(1)
	})

	test('Desktop: a new window is not placed on top of the one that asked', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const first = await (await s.app.browserWindow(s.page)).evaluate((w) => w.getBounds())
		const opened = await openThrough(s, s.page, plan)
		const second = await (await s.app.browserWindow(opened)).evaluate((w) => w.getBounds())
		expect([second.x, second.y]).not.toEqual([first.x, first.y])
	})

	test('Desktop: the window opens on the bytes of the file, not on a copy kept by the shell', async ({
		start,
	}) => {
		const s = await start()
		// A window opened on a file that is then changed on disk still holds what it read.
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const first = await openThrough(s, s.page, plan)
		expect((await readShapes(first)).map((x) => x.id)).toEqual(['A', 'B'])
		// The file changes on disk. Its window is closed first, because a file another window holds
		// is no longer opened again (spec `desktop-shell`, "A file is open in at most one window");
		// the point of the scenario is unchanged: the new window reads the bytes on disk, never a
		// copy the shell kept of that path.
		await closeWindow(s.app, first)
		await expect.poll(() => s.app.windows()).toHaveLength(1)
		await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: { shapes: [base('Z', 0, 0)] } })
		const second = await openThrough(s, s.page, plan)
		expect((await readShapes(second)).map((x) => x.id)).toEqual(['Z'])
	})
})

test.describe('The document title reaches the window title', () => {
	test('Desktop: the window title follows the document title', async ({ start }) => {
		const s = await start()
		const before = await readDocument(s.page)
		const history = await readHistory(s.page)
		await setProperties(s.page, { title: 'Plan 2027' })
		// A property change modifies the document, so the title carries the dot of `undo-redo`.
		await expect.poll(() => titleOf(s.app, s.page)).toBe('• Plan 2027 - TimeToUnfix')
		expect(s.app.windows()).toHaveLength(1)
		expect(await readDocument(s.page)).toEqual(before)
		expect(await readHistory(s.page)).toEqual(history)
	})

	test('Desktop: an opened file names its window after its title', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', NAMED)
		const opened = await openThrough(s, s.page, plan)
		await expect.poll(() => titleOf(s.app, opened)).toBe('Plan 2027 - TimeToUnfix')
		// The window that asked keeps the name of the application.
		expect(await titleOf(s.app, s.page)).toBe('TimeToUnfix')
	})

	test('Desktop: a save keeps the document title', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', NAMED)
		const opened = await openThrough(s, s.page, plan)
		await expect.poll(() => titleOf(s.app, opened)).toBe('Plan 2027 - TimeToUnfix')
		await press(opened, 'save')
		await settle(opened)
		expect(await titleOf(s.app, opened)).toBe('Plan 2027 - TimeToUnfix')
		// The file of the window, written in place: no dialog.
		expect((await s.dialogs.counts()).save).toBe(0)
	})

	test('Desktop: removing the title restores the file name', async ({ start }) => {
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', NAMED)
		const opened = await openThrough(s, s.page, plan)
		await expect.poll(() => titleOf(s.app, opened)).toBe('Plan 2027 - TimeToUnfix')
		await openProperties(opened)
		await propertiesTitle(opened).fill('')
		await applyProperties(opened)
		// The file records the title, so erasing it leaves the document modified: the file name
		// comes back with the dot of `undo-redo`.
		await expect.poll(() => titleOf(s.app, opened)).toBe('• plan.ttufx - TimeToUnfix')
	})

	test('Desktop: the shell ignores a title it cannot use', async ({ start }) => {
		const s = await start()
		await setProperties(s.page, { title: 'Plan 2027' })
		await expect.poll(() => titleOf(s.app, s.page)).toBe('• Plan 2027 - TimeToUnfix')
		await s.page.evaluate(() => {
			const api = (window as unknown as { ttufx: Record<string, unknown> }).ttufx
			const set = api.setDocumentTitle as (value: unknown) => void
			set(42)
			set('a'.repeat(201))
		})
		await settle(s.page)
		expect(await titleOf(s.app, s.page)).toBe('• Plan 2027 - TimeToUnfix')
		await expect(s.page.getByRole('alert')).toHaveCount(0)
	})
})
