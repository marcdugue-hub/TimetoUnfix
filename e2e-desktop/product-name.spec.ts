import { execFileSync } from 'node:child_process'
import type { ElectronApplication } from '@playwright/test'
import { graphicalSession, NO_GRAPHICAL_SESSION_REASON } from './helpers/os'
import { closeWindow, expect, test, titleOf } from './helpers/session'

/** The label of the first menu of the application menu. */
function firstMenuLabel(app: ElectronApplication): Promise<string | undefined> {
	return app.evaluate(({ Menu }) => Menu.getApplicationMenu()?.items[0]?.label)
}

/**
 * The name in the output of `lsappinfo info -only name`, in the two formats seen so far: a
 * `"LSDisplayName"="X"` line (the macOS on which decision 0056 checked the test), else the leading
 * quoted value of the header, `"X" ASN:…` (macOS 27.2), which is the value of the requested key
 * (`[ NULL ]` there means no name). Empty when neither gives one.
 */
function nameInInfo(info: string): string {
	const line = /"LSDisplayName"="([^"]*)"/.exec(info)
	if (line) return line[1] ?? ''
	return /^\s*"([^"]*)"\s+ASN:/.exec(info)?.[1] ?? ''
}

/**
 * The name LaunchServices knows the running application by: the one the Dock, the application
 * switcher and Activity Monitor show. Empty while the application is not registered yet.
 */
function systemName(pid: number): string {
	try {
		const asn = execFileSync('lsappinfo', ['find', `pid=${pid}`], { encoding: 'utf8' }).trim()
		if (!asn) return ''
		const info = execFileSync('lsappinfo', ['info', '-only', 'name', asn], { encoding: 'utf8' })
		return nameInInfo(info)
	} catch {
		return ''
	}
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
})
