import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createServer, resolveConfig } from 'vite'
import { expect, test } from 'vitest'

test('Development privacy › Agents run without project telemetry hooks or launchers', () => {
	const retired = [
		'.opencode/plugins/telemetry-check.js',
		'ops/telemetry/launch.sh',
		'ops/telemetry/ensure.sh',
	]
	expect(retired.filter((path) => existsSync(path))).toEqual([])
})

test('Development privacy › Docker excludes local notes from builds', () => {
	expect(readFileSync('.dockerignore', 'utf8').split('\n')).toContain('_Marc/')
})

test('Development privacy › Linux tests mount only selected inputs', () => {
	expect(readFileSync('tooling/scripts/e2e-linux.sh', 'utf8')).not.toContain('"$PWD":/work ')
})

test('Development privacy › Vite excludes private notes from serving and watching', async () => {
	const { server } = await resolveConfig({}, 'serve')
	expect(server.fs.deny).toEqual(expect.arrayContaining(['**/_Marc/**', '.env', '**/.git/**']))
	expect(server.watch?.ignored).toContain('**/_Marc/**')
})

test('Development privacy › Local material cannot be read from the dev server', async () => {
	const root = mkdtempSync(join(tmpdir(), 'ttufx-http-'))
	const marker = 'fixture-content-must-stay-private'
	const folders = ['_Marc', 'screenshots', 'export_miro']
	const server = await createServer({
		root,
		configFile: resolve('vite.config.ts'),
		logLevel: 'silent',
		server: { host: '127.0.0.1', port: 0, strictPort: false, watch: null },
		optimizeDeps: { noDiscovery: true },
	})
	try {
		writeFileSync(join(root, 'public.txt'), 'visible')
		for (const folder of folders) {
			mkdirSync(join(root, folder))
			writeFileSync(join(root, folder, 'fixture.txt'), marker)
		}
		await server.listen()
		const url = server.resolvedUrls?.local[0]
		expect(await (await fetch(new URL('public.txt', url))).text()).toBe('visible')
		for (const folder of folders) {
			for (const suffix of ['', '?raw']) {
				const response = await fetch(new URL(`${folder}/fixture.txt${suffix}`, url))
				expect.soft(response.status, folder).toBe(403)
				expect.soft(await response.text(), folder).not.toContain(marker)
			}
		}
	} finally {
		await server.close()
		rmSync(root, { recursive: true, force: true })
	}
})
