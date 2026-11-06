import { rm } from 'node:fs/promises'
import type { ElectronApplication, Page } from '@playwright/test'
import { base } from '../e2e/helpers'
import { launch, windowOpenedBy } from './helpers/app'
import { stubDialogs } from './helpers/dialogs'
import { chooseMenuItem, focusWindow } from './helpers/menu'
import {
	applicationEnded,
	closeWindow,
	expect,
	openThrough,
	test,
	titleOf,
	writeDoc,
} from './helpers/session'

const PLAN = { shapes: [base('A', 100, 100)] }
const FRENCH = { shapes: [base('A', 100, 100)], language: 'fr' as const }

/** The labels of the menu bar, on every platform. */
function menuBarLabels(app: ElectronApplication): Promise<string[]> {
	return app.evaluate(({ Menu }) => Menu.getApplicationMenu()?.items.map((i) => i.label) ?? [])
}

/** The ids of the shapes a page shows. */
async function idsOf(page: Page): Promise<string[]> {
	const shapes = await page
		.locator('[data-shape-id]')
		.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-shape-id') ?? ''))
	return shapes
}

test.describe('The application outlives its windows on macOS', () => {
	test('macOS: the last window closed keeps the application running', async ({ start }) => {
		test.skip(process.platform !== 'darwin', 'the application outlives its windows on macOS only')
		const s = await start()

		await closeWindow(s.app, s.page)

		await expect.poll(() => s.app.windows()).toHaveLength(0)
		expect(await applicationEnded(s.app)).toBe(false)
		// An unmodified document is not asked about.
		expect(await s.dialogs.messageCalls()).toHaveLength(0)
	})

	test('macOS: a Dock click opens a blank window', async ({ start }) => {
		test.skip(process.platform !== 'darwin', 'the application outlives its windows on macOS only')
		const s = await start()
		await closeWindow(s.app, s.page)
		await expect.poll(() => s.app.windows()).toHaveLength(0)

		// A click on the Dock icon activates the application, which the shell hears as `activate`.
		const opened = await windowOpenedBy(s.app, () =>
			s.app.evaluate(({ app }) => {
				app.emit('activate')
			}),
		)

		expect(await titleOf(s.app, opened)).toBe('TimeToUnfix')
		expect(s.app.windows()).toHaveLength(1)
		expect(await s.dialogs.counts()).toEqual({ open: 0, save: 0 })
	})

	test('macOS: a Dock click without the test hook opens the starting board', async () => {
		test.skip(process.platform !== 'darwin', 'the application outlives its windows on macOS only')
		const desktop = await launch({ hook: false })
		const dialogs = await stubDialogs(desktop.app)
		try {
			await closeWindow(desktop.app, desktop.page)
			await expect.poll(() => desktop.app.windows()).toHaveLength(0)

			// Without the test hook the page never reports `ready`: the board is read from what it draws.
			const next = desktop.app.waitForEvent('window')
			await desktop.app.evaluate(({ app }) => {
				app.emit('activate')
			})
			const opened = await next

			await expect(opened.locator('[data-shape-id]')).toHaveCount(1)
			const kinds = await opened
				.locator('[data-shape-id]')
				.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-kind')))
			expect(kinds).toEqual(['baseStronglyAligned'])
			expect(await titleOf(desktop.app, opened)).toBe('TimeToUnfix')
			expect(await dialogs.counts()).toEqual({ open: 0, save: 0 })
		} finally {
			await desktop.app.close().catch(() => undefined)
			await dialogs.dispose()
			await rm(desktop.userData, { recursive: true, force: true }).catch(() => undefined)
		}
	})

	test('macOS: New works with no window', async () => {
		test.skip(process.platform !== 'darwin', 'the application outlives its windows on macOS only')
		// No test hook: the new window shows the production start, its single starting Base.
		const desktop = await launch({ hook: false })
		const dialogs = await stubDialogs(desktop.app)
		try {
			await expect(desktop.page.locator('[data-shape-id]')).toHaveCount(1)
			await closeWindow(desktop.app, desktop.page)
			await expect.poll(() => desktop.app.windows()).toHaveLength(0)

			const opened = desktop.app.waitForEvent('window')
			await chooseMenuItem(desktop.app, 'new')
			const page = await opened

			await expect(page.locator('[data-shape-id]')).toHaveCount(1)
			const kinds = await page
				.locator('[data-shape-id]')
				.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-kind')))
			expect(kinds).toEqual(['baseStronglyAligned'])
			expect(desktop.app.windows()).toHaveLength(1)
			// The shell showed no native dialog to open the window.
			expect(await dialogs.counts()).toEqual({ open: 0, save: 0 })
		} finally {
			await desktop.app.close().catch(() => undefined)
			await dialogs.dispose()
			await rm(desktop.userData, { recursive: true, force: true }).catch(() => undefined)
		}
	})

	test('macOS: a recent file opens with no window', async ({ start }) => {
		test.skip(process.platform !== 'darwin', 'the application outlives its windows on macOS only')
		const s = await start()
		const plan = await writeDoc(s.dialogs.dir, 'plan.ttufx', { document: PLAN })
		const opened = await openThrough(s, s.page, plan)
		await closeWindow(s.app, opened)
		await closeWindow(s.app, s.page)
		await expect.poll(() => s.app.windows()).toHaveLength(0)

		const again = await windowOpenedBy(s.app, () => chooseMenuItem(s.app, 'recent-0'))

		expect(s.app.windows()).toHaveLength(1)
		expect(await titleOf(s.app, again)).toBe('plan.ttufx - TimeToUnfix')
		expect(await idsOf(again)).toEqual(['A'])
	})

	test('Windows and Linux quit with the last window', async ({ start }) => {
		test.skip(process.platform === 'darwin', 'macOS keeps the application running')
		const s = await start()

		await closeWindow(s.app, s.page)

		await expect.poll(() => applicationEnded(s.app)).toBe(true)
	})
})

test.describe('The menu follows the language of the document of the focused window, English by default', () => {
	test('macOS: the menu with no window speaks English', async ({ start }) => {
		test.skip(process.platform !== 'darwin', 'only macOS has a window-less application')
		const s = await start({ lang: 'fr' })
		const french = await writeDoc(s.dialogs.dir, 'french.ttufx', { document: FRENCH })
		const opened = await openThrough(s, s.page, french)
		await focusWindow(s.app, opened)
		// The document of the window is French: the menu is too.
		await expect.poll(() => menuBarLabels(s.app)).toContain('Fichier')

		await closeWindow(s.app, opened)
		await closeWindow(s.app, s.page)

		await expect.poll(() => s.app.windows()).toHaveLength(0)
		expect(await applicationEnded(s.app)).toBe(false)
		// With no window the menu is English, on a French host as on any other.
		await expect.poll(() => menuBarLabels(s.app)).toContain('File')
	})
})
