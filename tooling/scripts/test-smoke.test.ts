import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { smokeRun } from './test-smoke'

/** The cross-browser smoke started the same way on every system (change `cross-browser-smoke`, D7). */
describe('The cross-browser smoke runs on every system', () => {
	it('The smoke runs the three projects with the variable that defines them', () => {
		const run = smokeRun([], { PATH: '/bin' }, 'darwin')
		expect(run.command).toBe('npx')
		expect(run.args).toEqual([
			'playwright',
			'test',
			'--project=firefox',
			'--project=webkit',
			'--project=webkit-touch',
		])
		expect(run.env).toEqual({ PATH: '/bin', TTUFX_CROSS_BROWSER: '1' })
		expect(run.shell).toBe(false)
	})

	it('The arguments given to the smoke reach Playwright', () => {
		const run = smokeRun(['tests/e2e/cross-browser.spec.ts', '-g', 'paste'], {}, 'linux')
		expect(run.args.slice(-3)).toEqual(['tests/e2e/cross-browser.spec.ts', '-g', 'paste'])
	})

	it('On Windows the command goes through the shell', () => {
		const run = smokeRun([], {}, 'win32')
		expect(run.command).toBe('npx.cmd')
		expect(run.shell).toBe(true)
	})

	it('The script test:smoke starts the smoke through Node', () => {
		const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'))
		expect(pkg.scripts['test:smoke']).toBe('node tooling/scripts/test-smoke.ts')
	})
})
