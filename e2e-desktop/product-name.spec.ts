import { execFileSync } from 'node:child_process'
import type { ElectronApplication } from '@playwright/test'
import {
	graphicalSession,
	NO_GRAPHICAL_SESSION_REASON,
	OS_KEYS,
	OS_KEYS_REASON,
	systemBundlePath,
	systemName,
} from './helpers/os'
import { closeWindow, expect, test, titleOf } from './helpers/session'

/** The label of the first menu of the application menu. */
function firstMenuLabel(app: ElectronApplication): Promise<string | undefined> {
	return app.evaluate(({ Menu }) => Menu.getApplicationMenu()?.items[0]?.label)
}

/** The labels of the Dock tiles, read through System Events (needs the Accessibility permission). */
function dockLabels(): string[] {
	const out = execFileSync(
		'osascript',
		[
			'-e',
			'tell application "System Events" to tell process "Dock" to get name of every UI element of list 1',
		],
		{ encoding: 'utf8', timeout: 10_000 },
	)
	return out.trim().split(', ')
}

function count(labels: string[], label: string): number {
	return labels.filter((l) => l === label).length
}

test.describe('The application is called TimeToUnfix', () => {
	test('The application reports its name', async ({ start }) => {
		const s = await start()
		expect(await s.app.evaluate(({ app }) => app.name)).toBe('TimeToUnfix')
	})

	test('A window without a document is named after the product', async ({ start }) => {
		const s = await start()
		expect(await titleOf(s.app, s.page)).toBe('TimeToUnfix')
		expect(await s.page.title()).toBe('TimeToUnfix')
	})

	test('macOS: the first menu of the running application is TimeToUnfix', async ({ start }) => {
		test.skip(process.platform !== 'darwin', 'the application menu has a first menu on macOS only')
		const s = await start()
		expect(await firstMenuLabel(s.app)).toBe('TimeToUnfix')

		// The application outlives its windows: the menu bar still says the name with none open.
		await closeWindow(s.app, s.page)
		await expect.poll(() => s.app.windows()).toHaveLength(0)
		expect(await firstMenuLabel(s.app)).toBe('TimeToUnfix')
	})

	test('macOS: the system names the development launch TimeToUnfix', async ({ start }) => {
		test.skip(process.platform !== 'darwin', 'the system names a bundle on macOS only')
		test.skip(!graphicalSession(), NO_GRAPHICAL_SESSION_REASON)
		const s = await start()
		const pid = s.app.process().pid as number
		await expect.poll(() => systemName(pid), { timeout: 10_000 }).toBe('TimeToUnfix')
	})

	test('macOS: the development launch starts from a bundle named TimeToUnfix', async ({
		start,
	}) => {
		test.skip(process.platform !== 'darwin', 'the system names a bundle on macOS only')
		test.skip(!graphicalSession(), NO_GRAPHICAL_SESSION_REASON)
		const s = await start()
		const pid = s.app.process().pid as number
		await expect
			.poll(() => systemBundlePath(pid), { timeout: 10_000 })
			.toMatch(/\/TimeToUnfix\.app$/)
	})

	test('macOS: the Dock names the development launch TimeToUnfix', async ({ start }) => {
		test.skip(!OS_KEYS, OS_KEYS_REASON)
		// Counted against the Dock before the start: other instances of the owner may be running.
		const before = dockLabels()
		await start()
		await expect
			.poll(
				() => {
					const now = dockLabels()
					return {
						timeToUnfix: count(now, 'TimeToUnfix'),
						moreElectron: count(now, 'Electron') > count(before, 'Electron'),
					}
				},
				{ timeout: 10_000 },
			)
			.toEqual({ timeToUnfix: count(before, 'TimeToUnfix') + 1, moreElectron: false })
	})
})
