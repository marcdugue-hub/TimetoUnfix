import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { encodeRequest, runShell } from './helpers/render'

/**
 * `ttufx render` and the render mode of the shell (change `agent-render`; specs `agent-cli`,
 * `export`, `desktop-shell`). Needs `npm run build && npm run build:electron` first.
 */

test.describe('The render mode loads only its document and writes only its output', () => {
	test('A malformed render request is refused', async () => {
		test.setTimeout(120_000)
		const folder = await mkdtemp(join(tmpdir(), 'ttufx-render-malformed-'))
		try {
			const valid = {
				version: 1,
				file: join(folder, 'plan.ttufx'),
				out: join(folder, 'page.png'),
				target: { page: 'page-0' },
				format: 'png',
			}
			const malformed = {
				'not base64': 'not base64 at all!',
				'not JSON': Buffer.from('{not json', 'utf8').toString('base64'),
				'no output': encodeRequest({ ...valid, out: undefined }),
				'a relative path': encodeRequest({ ...valid, out: 'page.png' }),
				'an unknown format': encodeRequest({ ...valid, format: 'jpg' }),
				'a scale of 5': encodeRequest({ ...valid, scale: 5 }),
				'an unknown kind of target': encodeRequest({ ...valid, target: { layer: 'x' } }),
			}
			const runs = await Promise.all(
				Object.entries(malformed).map(async ([name, raw]) => ({
					name,
					run: await runShell([`--render=${raw}`], { cwd: folder }),
				})),
			)
			for (const { name, run } of runs) expect(run.code, `${name}: ${run.stderr}`).toBe(64)
			expect(await readdir(folder)).toEqual([])
		} finally {
			await rm(folder, { recursive: true, force: true })
		}
	})
})
