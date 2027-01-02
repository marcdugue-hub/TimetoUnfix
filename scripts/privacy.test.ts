import { existsSync, readFileSync } from 'node:fs'
import { resolveConfig } from 'vite'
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
	expect(readFileSync('scripts/e2e-linux.sh', 'utf8')).not.toContain('"$PWD":/work ')
})

test('Development privacy › Vite excludes private notes from serving and watching', async () => {
	const { server } = await resolveConfig({}, 'serve')
	expect(server.fs.deny).toEqual(expect.arrayContaining(['**/_Marc/**', '.env', '**/.git/**']))
	expect(server.watch?.ignored).toContain('**/_Marc/**')
})
