import { execFileSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import pkg from '../package.json' with { type: 'json' }
import { editorReady, launchPackaged, type Packaged } from './helpers/app'

/** The file name of the command-line tool on this system (change `agent-cli`, design D11). */
const BINARY = process.platform === 'win32' ? 'ttufx.exe' : 'ttufx'

/**
 * The path of `bin/ttufx` in the resources of the running app: an AppImage only shows its files
 * while it runs, so the path is read from the app itself.
 */
async function packagedCli({ app, page }: Packaged): Promise<string> {
	await editorReady(page)
	const resources = await app.evaluate(() => process.resourcesPath)
	return join(resources, 'bin', BINARY)
}

test.describe('The package carries the command-line tool', () => {
	test('The package holds the command-line tool', async () => {
		const packaged = await launchPackaged()
		try {
			const cli = await packagedCli(packaged)
			expect(existsSync(cli), `${cli} exists`).toBe(true)
			if (process.platform !== 'win32') {
				expect(statSync(cli).mode & 0o111, `${cli} is executable`).not.toBe(0)
			}
		} finally {
			await packaged.app.close()
		}
	})

	test('The packaged command-line tool prints the package version', async () => {
		const packaged = await launchPackaged()
		try {
			const cli = await packagedCli(packaged)
			// While the app runs: the AppImage is mounted (or extracted) only then.
			const printed = execFileSync(cli, ['version'], { encoding: 'utf8' })
			expect(printed.trim()).toBe(pkg.version)
		} finally {
			await packaged.app.close()
		}
	})
})
