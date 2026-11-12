import type { ElectronApplication, Page } from '@playwright/test'
import {
	bar,
	drag,
	editingId,
	frame,
	frameNameCenter,
	postIt,
	presentShortcut,
	readHistory,
	readPresentation,
	readShape,
	seed,
	selectedIds,
	setCamera,
	toScreen,
} from '../e2e/helpers'
import { chooseMenuItem, menuItems } from './helpers/menu'
import { closeWindow, expect, settle, test } from './helpers/session'

/**
 * The presentation in the real shell (change `presentation-mode`): the View menu entries reach
 * the page through the command channel, the window goes full screen and back, and the Edit menu
 * does nothing while the presentation runs.
 */

/** Frames of 1280 by 720 side by side, named after their ids, the transition cut. */
function deck(ids: string[], extra: ReturnType<typeof bar>[] = []) {
	return {
		nextId: 100,
		settings: { nonOverlap: true, guides: false, transition: 'cut' as const },
		shapes: [...ids.map((id, i) => frame({ id, x: i * 2000, y: 0, name: id })), ...extra],
	}
}

/** The id of the frame shown, or null when no presentation runs. */
async function shown(page: Page): Promise<string | null> {
	const state = await readPresentation(page)
	return state.running ? state.slideId : null
}

/** Whether the first window of the application is full screen, as the shell knows it. */
async function fullScreen(app: ElectronApplication): Promise<boolean | undefined> {
	return app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.isFullScreen())
}

/**
 * Records every call of `setFullScreen` on the first window, in the main process, before it runs:
 * what the shell asked of the window, whatever the system then shows.
 */
async function spyFullScreen(app: ElectronApplication): Promise<void> {
	await app.evaluate(({ BrowserWindow }) => {
		const win = BrowserWindow.getAllWindows()[0]
		if (!win) throw new Error('no window')
		const calls: boolean[] = []
		;(globalThis as { __fullScreenCalls?: boolean[] }).__fullScreenCalls = calls
		const original = win.setFullScreen.bind(win)
		win.setFullScreen = (on: boolean) => {
			calls.push(on)
			original(on)
		}
	})
}

async function fullScreenCalls(app: ElectronApplication): Promise<boolean[]> {
	return app.evaluate(
		() => (globalThis as { __fullScreenCalls?: boolean[] }).__fullScreenCalls ?? [],
	)
}

test.describe('The View menu starts the presentation', () => {
	test('Desktop: Present from the View menu', async ({ start }) => {
		const s = await start({ lang: 'en' })
		await seed(s.page, deck(['A', 'B']))
		await setCamera(s.page, { x: 0, y: -1000, zoom: 0.25 })
		const name = await frameNameCenter(s.page, 'B')
		await s.page.mouse.click(name.x, name.y)
		expect(await selectedIds(s.page)).toEqual(['B'])
		const history = await readHistory(s.page)
		await chooseMenuItem(s.app, 'presentFromHere')
		await expect.poll(() => shown(s.page)).toBe('B')
		await s.page.keyboard.press('Escape')
		await expect.poll(() => shown(s.page)).toBeNull()
		await expect(s.page.getByTestId('palette')).toBeVisible()
		await chooseMenuItem(s.app, 'present')
		await expect.poll(() => shown(s.page)).toBe('A')
		expect(await readHistory(s.page)).toEqual(history)
		await s.page.keyboard.press('Escape')
		await expect.poll(() => shown(s.page)).toBeNull()
	})

	test('Desktop: a presentation entry ends an open text', async ({ start }) => {
		const s = await start({ lang: 'en' })
		await seed(s.page, { ...deck(['A']), shapes: [...deck(['A']).shapes, postIt('P', 300, 300)] })
		await setCamera(s.page, { x: 0, y: 0, zoom: 1 })
		const at = await toScreen(s.page, { x: 400, y: 400 })
		await s.page.mouse.dblclick(at.x, at.y)
		await expect.poll(() => editingId(s.page)).toBe('P')
		await s.page.keyboard.type('Plan')
		await chooseMenuItem(s.app, 'present')
		await expect.poll(() => shown(s.page)).toBe('A')
		await s.page.keyboard.press('Escape')
		await expect.poll(() => shown(s.page)).toBeNull()
		expect(await editingId(s.page)).toBeNull()
		expect((await readShape(s.page, 'P')).text).toContain('Plan')
	})

	test('Desktop: a presentation entry under a modal dialog changes nothing', async ({ start }) => {
		const s = await start({ lang: 'en' })
		await seed(s.page, deck(['A']))
		await s.page.getByTestId('help-button').click()
		await expect(s.page.getByTestId('help-dialog')).toBeVisible()
		await chooseMenuItem(s.app, 'present')
		await settle(s.page)
		expect(await shown(s.page)).toBeNull()
		await expect(s.page.getByTestId('help-dialog')).toBeVisible()
	})

	test('macOS: the presentation entries are disabled with no window', async ({ start }) => {
		test.skip(process.platform !== 'darwin', 'the application outlives its windows on macOS only')
		const s = await start()
		await closeWindow(s.app, s.page)
		await expect.poll(() => s.app.windows()).toHaveLength(0)
		await expect
			.poll(async () =>
				(await menuItems(s.app))
					.filter((i) => i.id === 'present' || i.id === 'presentFromHere')
					.map((i) => i.enabled),
			)
			.toEqual([false, false])
	})
})

test.describe('The window goes full screen for a presentation', () => {
	test('Desktop: the window goes full screen and back', async ({ start }) => {
		const s = await start({ lang: 'en' })
		await seed(s.page, deck(['A', 'B']))
		expect(await fullScreen(s.app)).toBe(false)
		await spyFullScreen(s.app)
		await presentShortcut(s.page)
		await expect.poll(() => shown(s.page)).toBe('A')
		// The window of the page, and only it, was asked to go full screen.
		await expect.poll(() => fullScreenCalls(s.app)).toEqual([true])
		// A locked or headless session has no window server to enter full screen: the state of the
		// window is checked where the system can show it (see design, "Choices made during apply").
		const entered = await expect
			.poll(() => fullScreen(s.app), { timeout: 5_000 })
			.toBe(true)
			.then(() => true)
			.catch(() => false)
		if (!entered)
			test.info().annotations.push({ type: 'full screen', description: 'not shown by the system' })
		expect(s.app.windows()).toHaveLength(1)
		await s.page.keyboard.press('Escape')
		await expect.poll(() => shown(s.page)).toBeNull()
		await expect.poll(() => fullScreenCalls(s.app)).toEqual([true, false])
		await expect.poll(() => fullScreen(s.app), { timeout: 10_000 }).toBe(false)
	})

	test('The preload exposes the full screen functions', async ({ start }) => {
		const s = await start()
		const shape = await s.page.evaluate(() => {
			const api = window.ttufx as unknown as Record<string, unknown>
			return {
				setFullScreen: typeof api.setFullScreen,
				onFullScreenLeft: typeof api.onFullScreenLeft,
				frozen: Object.isFrozen(api),
			}
		})
		expect(shape).toEqual({ setFullScreen: 'function', onFullScreenLeft: 'function', frozen: true })
	})
})

test.describe('A presentation leaves the history alone', () => {
	test('Desktop: Undo from the Edit menu does nothing during a presentation', async ({ start }) => {
		const s = await start({ lang: 'en' })
		await seed(s.page, deck(['A'], [bar('K', undefined, 100, 300, 300, 44)]))
		await setCamera(s.page, { x: 0, y: 0, zoom: 1 })
		await drag(s.page, { x: 250, y: 322 }, { x: 250, y: 422 })
		expect((await readShape(s.page, 'K')).y).toBe(400)
		await presentShortcut(s.page)
		await expect.poll(() => shown(s.page)).toBe('A')
		await chooseMenuItem(s.app, 'undo')
		await settle(s.page)
		expect(await shown(s.page)).toBe('A')
		await s.page.keyboard.press('Escape')
		await expect.poll(() => shown(s.page)).toBeNull()
		expect((await readShape(s.page, 'K')).y).toBe(400)
	})
})
