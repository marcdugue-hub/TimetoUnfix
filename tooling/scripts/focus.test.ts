import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

function plan(...paths: string[]) {
	const command = JSON.parse(readFileSync('package.json', 'utf8')).scripts['test:focus']
	expect(command).toBe('node tooling/scripts/focus.ts')
	const run = spawnSync(process.execPath, ['tooling/scripts/focus.ts', '--plan', ...paths], {
		encoding: 'utf8',
	})
	expect(run.status, run.stderr).toBe(0)
	return JSON.parse(run.stdout)
}

test('Targeted checks › Combine affected domains without duplicating tests', () => {
	expect(
		plan(
			'apps/editor/src/app/collab/auth.ts',
			'crates/board-server/src/lib.rs',
			'crates/board-file/src/lib.rs',
		),
	).toEqual([
		'tests/e2e/document-file.spec.ts',
		'tests/e2e/guest-links.spec.ts',
		'tests/e2e/live-sync.spec.ts',
		'tests/e2e/online-client.spec.ts',
	])
	expect(plan('apps/editor/src/app/text/overlay.ts')).toEqual(['tests/e2e/text-style.spec.ts'])
	expect(plan('apps/desktop/main.ts')).toEqual(['desktop'])
})

test('Targeted checks › Unknown and shared inputs fall back to full regression', () => {
	for (const file of [
		'Cargo.lock',
		'assets/templates/a.ttufx',
		'new/path',
		'tooling/scripts/build-core.sh',
	]) {
		expect(plan('apps/desktop/main.ts', file)).toEqual(['full'])
	}
})
