import { execFile, execFileSync } from 'node:child_process'
import {
	existsSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	statSync,
	writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import pkg from '../../package.json' with { type: 'json' }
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

/** Runs a program without blocking the test, so that the app it drives keeps answering. */
function run(
	file: string,
	args: string[],
	opts: { cwd: string; env: NodeJS.ProcessEnv },
): Promise<{ code: number | null; stdout: string; stderr: string }> {
	return new Promise((resolve) => {
		execFile(file, args, { ...opts, encoding: 'utf8' }, (error, stdout, stderr) => {
			const code = error ? (typeof error.code === 'number' ? error.code : null) : 0
			resolve({ code, stdout, stderr })
		})
	})
}

test.describe('The packaged command-line tool renders with its app', () => {
	test('The packaged command-line tool renders a page', async () => {
		test.setTimeout(180_000)
		const packaged = await launchPackaged()
		const dir = realpathSync(mkdtempSync(join(tmpdir(), 'ttufx-packaged-render-')))
		try {
			const cli = await packagedCli(packaged)
			execFileSync(cli, ['new', 'plan.ttufx'], { cwd: dir })
			writeFileSync(
				join(dir, 'commands.json'),
				JSON.stringify([{ op: 'create', kind: 'postIt', text: 'Hello' }]),
			)
			execFileSync(cli, ['apply', 'plan.ttufx', 'commands.json'], { cwd: dir })
			// The smoke finds the package with TTUFX_APP: the tool must find its app without it.
			const env = { ...process.env }
			delete env.TTUFX_APP
			const rendered = await run(
				cli,
				['render', 'plan.ttufx', '--page', '1', '--out', 'page.png', '--json'],
				{ cwd: dir, env },
			)
			expect(rendered.code, rendered.stdout + rendered.stderr).toBe(0)
			const bytes = readFileSync(join(dir, 'page.png'))
			expect([...bytes.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
			const [file] = (JSON.parse(rendered.stdout) as { files: { width: number; height: number }[] })
				.files
			expect(file?.width).toBeGreaterThan(0)
			expect(file?.height).toBeGreaterThan(0)
			expect(packaged.app.windows()).toHaveLength(1)
		} finally {
			await packaged.app.close()
			rmSync(dir, { recursive: true, force: true })
		}
	})
})
