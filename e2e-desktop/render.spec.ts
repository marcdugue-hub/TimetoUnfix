import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { postIt, readDocument, readHistory } from '../e2e/helpers'
import { encodeRequest, runShell } from './helpers/render'
import { test as desktop, writeDoc } from './helpers/session'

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

desktop.describe('The host adapter carries the job and the result of a render', () => {
	desktop('A normal window has no render job', async ({ start }) => {
		const s = await start()
		const job = await s.page.evaluate(async () => {
			const api = window.ttufx as unknown as Record<string, unknown> | undefined
			if (typeof api?.renderJob !== 'function') return `renderJob is ${typeof api?.renderJob}`
			return (api.renderJob as () => Promise<unknown>)()
		})
		expect(job).toBeNull()
	})

	desktop('A result outside a render window is ignored', async ({ start }) => {
		const folder = await mkdtemp(join(tmpdir(), 'ttufx-render-outside-'))
		try {
			const file = await writeDoc(folder, 'plan.ttufx', {
				document: { shapes: [postIt('n1', 100, 100)] },
			})
			const s = await start({ args: [file] })
			const before = {
				document: await readDocument(s.page),
				history: await readHistory(s.page),
				windows: s.app.windows().length,
				files: (await readdir(folder)).sort(),
			}
			const answer = await s.page.evaluate(async () => {
				const api = window.ttufx as unknown as Record<string, unknown> | undefined
				if (typeof api?.finishRender !== 'function') {
					return `finishRender is ${typeof api?.finishRender}`
				}
				const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
				try {
					await (api.finishRender as (r: unknown) => Promise<unknown>)({
						ok: true,
						files: [{ bytes: png }],
					})
					return 'accepted'
				} catch {
					return 'refused'
				}
			})
			expect(answer).toBe('refused')
			expect(s.app.windows().length).toBe(before.windows)
			expect(await readDocument(s.page)).toEqual(before.document)
			expect(await readHistory(s.page)).toEqual(before.history)
			expect((await readdir(folder)).sort()).toEqual(before.files)
		} finally {
			await rm(folder, { recursive: true, force: true })
		}
	})
})
