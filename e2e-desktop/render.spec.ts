import { mkdtemp, readdir, readFile, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import {
	bar,
	base,
	decodePng,
	frame,
	frameChoice,
	PNG_SIGNATURE,
	pageIds,
	pixelsOf,
	pngSize,
	postIt,
	readDocument,
	readHistory,
	scopeOption,
	setExportChoices,
	switchPage,
} from '../e2e/helpers'
import { buildCli, ttufxOk } from '../e2e/helpers/cli'
import { focusWindow } from './helpers/menu'
import { readPdf } from './helpers/pdf'
import { RECENT_FILE } from './helpers/recent'
import { cliDocument, encodeRequest, idsOf, render, runShell } from './helpers/render'
import { test as desktop, press, type Session, writeDoc } from './helpers/session'

/** A temporary folder of a test, removed after it. */
async function folder(name: string): Promise<{ dir: string; remove: () => Promise<void> }> {
	// The canonical path (macOS links /var to /private/var), the one `ttufx` prints, since it
	// makes the output absolute from the folder it runs in.
	const dir = await realpath(await mkdtemp(join(tmpdir(), `ttufx-render-${name}-`)))
	return { dir, remove: () => rm(dir, { recursive: true, force: true }) }
}

/** The JSON a run printed with --json. */
function jsonOf(run: { stdout: string }): Record<string, unknown> {
	return JSON.parse(run.stdout) as Record<string, unknown>
}

/**
 * The document of the identity scenarios (spec `export`): a Base, its Governance Crew at the top
 * (L1 and the palette of `docs/business_needs/unfix/02-lire-le-schema.md`) and a Post-it holding "Alpha" in Lora. The
 * command language sets no font, so this file is written with the test helpers of `.ttufx`.
 */
const IDENTITY = {
	shapes: [
		base('B', 100, 100, 416, 400),
		{ id: 'G', kind: 'crewGovernance', parent: 'B', x: 157, y: 80, w: 303, h: 44 },
		{ ...postIt('P', 640, 160, 200, 200, 'Alpha'), font: 'lora' },
	],
}

/**
 * Exports the document of the window with the Export dialog (the whole drawing) into `path`,
 * through the stubbed save dialog, with the choices the test gives.
 */
async function exportFromDialog(
	s: Session,
	path: string,
	choices: { format: 'svg' | 'png'; scale?: 1 | 2 | 4; background?: boolean; grid?: boolean },
	frameId?: string,
): Promise<Uint8Array> {
	await s.dialogs.answerSave(path)
	await s.page.getByTestId('export-button').click()
	await s.page.getByTestId('export-dialog').waitFor()
	if (frameId !== undefined) {
		await scopeOption(s.page, 'frame').check()
		await frameChoice(s.page).selectOption(frameId)
	}
	await setExportChoices(s.page, choices)
	await s.page.getByTestId('export-confirm').click()
	await s.page.getByTestId('export-dialog').waitFor({ state: 'hidden' })
	await expect.poll(async () => (await readdir(s.dialogs.dir)).length).toBeGreaterThan(0)
	return new Uint8Array(await readFile(path))
}

/** The RGBA of every pixel of a PNG, decoded in a page. */
async function pixels(page: Page, bytes: Uint8Array) {
	return decodePng(page, bytes)
}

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

desktop.describe('Render draws the target into its output', () => {
	desktop.beforeAll(() => buildCli())

	desktop('A page is rendered to a PNG', async () => {
		desktop.setTimeout(120_000)
		const { dir, remove } = await folder('page-png')
		try {
			cliDocument(dir, [
				{ op: 'create', kind: 'base', label: 'Acme', children: [{ kind: 'crewGovernance' }] },
				{ op: 'create', kind: 'postIt', text: 'Hello' },
			])
			const run = await render(dir, [
				'plan.ttufx',
				'--page',
				'1',
				'--scale',
				'2',
				'--out',
				'page.png',
				'--json',
			])
			expect(run.code, run.stdout + run.stderr).toBe(0)
			const bytes = new Uint8Array(await readFile(join(dir, 'page.png')))
			expect([...bytes.slice(0, 8)]).toEqual(PNG_SIGNATURE)
			const { w, h } = pngSize(bytes)
			const files = jsonOf(run).files as { path: string; width: number; height: number }[]
			expect(files).toHaveLength(1)
			expect(files[0]?.path).toBe(join(dir, 'page.png'))
			expect(files[0]?.width).toBe(w)
			expect(files[0]?.height).toBe(h)
		} finally {
			await remove()
		}
	})

	desktop('A page is found by its name', async () => {
		desktop.setTimeout(120_000)
		const { dir, remove } = await folder('page-name')
		try {
			cliDocument(dir, [
				{ op: 'setPage', name: 'Today' },
				{ op: 'create', kind: 'crewBar', label: 'Checkout' },
				{ op: 'createPage', name: 'Target' },
				{ op: 'create', kind: 'postIt', text: 'Later' },
			])
			const run = await render(dir, [
				'plan.ttufx',
				'--page',
				'Target',
				'--format',
				'svg',
				'--out',
				'target.svg',
			])
			expect(run.code, run.stdout + run.stderr).toBe(0)
			const svg = await readFile(join(dir, 'target.svg'), 'utf8')
			expect(svg).toContain('Later')
			expect(svg).not.toContain('Checkout')
		} finally {
			await remove()
		}
	})
})

desktop.describe('A render gives the files of the Export dialog', () => {
	desktop.beforeAll(() => buildCli())

	desktop('Desktop: a rendered SVG is the SVG of the Export dialog', async ({ start }) => {
		desktop.setTimeout(120_000)
		const { dir, remove } = await folder('identity-svg')
		try {
			const file = await writeDoc(dir, 'plan.ttufx', { document: IDENTITY })
			const s = await start({ args: [file] })
			const dialog = await exportFromDialog(s, join(s.dialogs.dir, 'dialog.svg'), {
				format: 'svg',
				background: true,
				grid: false,
			})
			const run = await render(dir, [
				'plan.ttufx',
				'--page',
				'1',
				'--format',
				'svg',
				'--out',
				'render.svg',
			])
			expect(run.code, run.stdout + run.stderr).toBe(0)
			const rendered = new Uint8Array(await readFile(join(dir, 'render.svg')))
			expect(Buffer.from(rendered).equals(Buffer.from(dialog))).toBe(true)
		} finally {
			await remove()
		}
	})

	desktop(
		'Desktop: a rendered PNG has the size and the pixels of the Export dialog',
		async ({ start }) => {
			desktop.setTimeout(120_000)
			const { dir, remove } = await folder('identity-png')
			try {
				const file = await writeDoc(dir, 'plan.ttufx', { document: IDENTITY })
				const s = await start({ args: [file] })
				const dialog = await exportFromDialog(s, join(s.dialogs.dir, 'dialog.png'), {
					format: 'png',
					scale: 2,
				})
				const run = await render(dir, [
					'plan.ttufx',
					'--page',
					'1',
					'--scale',
					'2',
					'--out',
					'render.png',
				])
				expect(run.code, run.stdout + run.stderr).toBe(0)
				const rendered = new Uint8Array(await readFile(join(dir, 'render.png')))
				expect(pngSize(rendered)).toEqual(pngSize(dialog))
				const a = await pixels(s.page, dialog)
				const b = await pixels(s.page, rendered)
				// The pixels at the middle of the right end of the Governance Crew, inside the text of the
				// Post-it and at the top left corner are among these: every pixel is the same.
				expect(b.data.length).toBe(a.data.length)
				const differing = a.data.findIndex((v, i) => v !== b.data[i])
				expect(differing).toBe(-1)
			} finally {
				await remove()
			}
		},
	)
})

desktop.describe('Render draws the target into its output', () => {
	desktop.beforeAll(() => buildCli())

	desktop('A frame is rendered', async () => {
		desktop.setTimeout(120_000)
		const { dir, remove } = await folder('frame')
		try {
			cliDocument(dir, [
				{
					op: 'create',
					kind: 'frame',
					label: 'Intro',
					at: { x: 0, y: 0 },
					size: { w: 1280, h: 720 },
				},
				{ op: 'create', kind: 'postIt', text: 'Inside', at: { x: 100, y: 100 } },
				{ op: 'create', kind: 'postIt', text: 'Away', at: { x: 3000, y: 3000 } },
			])
			const run = await render(dir, [
				'plan.ttufx',
				'--frame',
				'Intro',
				'--format',
				'svg',
				'--out',
				'frame.svg',
			])
			expect(run.code, run.stdout + run.stderr).toBe(0)
			const svg = await readFile(join(dir, 'frame.svg'), 'utf8')
			expect(/viewBox="([^"]*)"/.exec(svg)?.[1]).toBe('0 0 1280 720')
			expect(svg).toContain('Inside')
			expect(svg).not.toContain('Away')
		} finally {
			await remove()
		}
	})

	desktop('A selection is rendered', async () => {
		desktop.setTimeout(120_000)
		const { dir, remove } = await folder('selection')
		try {
			cliDocument(dir, [
				{ op: 'create', kind: 'crewBar', label: 'Checkout' },
				{ op: 'create', kind: 'postIt', text: 'Note' },
			])
			const [crew] = idsOf(dir, 'crewBar')
			const run = await render(dir, [
				'plan.ttufx',
				'--selection-of',
				crew ?? '',
				'--format',
				'svg',
				'--out',
				'selection.svg',
			])
			expect(run.code, run.stdout + run.stderr).toBe(0)
			const svg = await readFile(join(dir, 'selection.svg'), 'utf8')
			expect(svg).toContain('Checkout')
			expect(svg).not.toContain('Note')
		} finally {
			await remove()
		}
	})
})

desktop.describe('A render gives the files of the Export dialog', () => {
	desktop.beforeAll(() => buildCli())

	desktop('Desktop: a rendered frame is the frame of the Export dialog', async ({ start }) => {
		desktop.setTimeout(120_000)
		const { dir, remove } = await folder('identity-frame')
		try {
			const file = await writeDoc(dir, 'plan.ttufx', {
				document: {
					shapes: [
						frame({ id: 'F', x: 0, y: 0, name: 'Intro' }),
						postIt('P', 200, 200, 200, 200, 'Inside'),
						bar('C', undefined, 1100, 300, 452, 44),
					],
				},
			})
			const s = await start({ args: [file] })
			const dialog = await exportFromDialog(
				s,
				join(s.dialogs.dir, 'dialog.svg'),
				{ format: 'svg' },
				'F',
			)
			const run = await render(dir, [
				'plan.ttufx',
				'--frame',
				'Intro',
				'--format',
				'svg',
				'--out',
				'render.svg',
			])
			expect(run.code, run.stdout + run.stderr).toBe(0)
			const rendered = new Uint8Array(await readFile(join(dir, 'render.svg')))
			expect(Buffer.from(rendered).equals(Buffer.from(dialog))).toBe(true)
		} finally {
			await remove()
		}
	})
})

/**
 * The deck of the presentation scenarios: the frames "A" with the Post-it "One" and "B" with
 * nothing on the first page, the frame "C" with the Post-it "Three" on the second.
 */
const DECK = [
	{ op: 'create', kind: 'frame', label: 'A', at: { x: 0, y: 0 }, size: { w: 1280, h: 720 } },
	{ op: 'create', kind: 'postIt', text: 'One', at: { x: 100, y: 100 } },
	{ op: 'create', kind: 'frame', label: 'B', at: { x: 1500, y: 0 }, size: { w: 1280, h: 720 } },
	{ op: 'createPage', name: 'Second' },
	{ op: 'create', kind: 'frame', label: 'C', at: { x: 0, y: 0 }, size: { w: 1280, h: 720 } },
	{ op: 'create', kind: 'postIt', text: 'Three', at: { x: 100, y: 100 } },
]

desktop.describe('Render draws the target into its output', () => {
	desktop.beforeAll(() => buildCli())

	desktop('The presentation is rendered to a PDF', async () => {
		desktop.setTimeout(120_000)
		const { dir, remove } = await folder('deck-pdf')
		try {
			cliDocument(dir, DECK)
			const run = await render(dir, [
				'plan.ttufx',
				'--presentation',
				'--format',
				'pdf',
				'--out',
				'deck.pdf',
			])
			expect(run.code, run.stdout + run.stderr).toBe(0)
			const bytes = new Uint8Array(await readFile(join(dir, 'deck.pdf')))
			expect(Buffer.from(bytes.slice(0, 5)).toString('latin1')).toBe('%PDF-')
			expect(readPdf(bytes).pages).toHaveLength(3)
		} finally {
			await remove()
		}
	})

	desktop('The presentation in PNG gives one image per slide', async () => {
		desktop.setTimeout(120_000)
		const { dir, remove } = await folder('deck-png')
		try {
			cliDocument(dir, DECK)
			const run = await render(dir, [
				'plan.ttufx',
				'--presentation',
				'--format',
				'png',
				'--scale',
				'1',
				'--out',
				'slides',
			])
			expect(run.code, run.stdout + run.stderr).toBe(0)
			const names = (await readdir(join(dir, 'slides'))).sort()
			expect(names).toEqual(['slide-01.png', 'slide-02.png', 'slide-03.png'])
			for (const name of names) {
				const bytes = new Uint8Array(await readFile(join(dir, 'slides', name)))
				expect(pngSize(bytes), name).toEqual({ w: 1280, h: 720 })
			}
		} finally {
			await remove()
		}
	})
})

desktop.describe('The presentation of a render in PNG or SVG gives one file per slide', () => {
	desktop.beforeAll(() => buildCli())

	desktop('Desktop: each slide file is the file of its frame', async ({ start }) => {
		desktop.setTimeout(180_000)
		const { dir, remove } = await folder('deck-svg')
		try {
			const file = cliDocument(dir, DECK)
			const [a, b, c] = idsOf(dir, 'frame')
			const run = await render(dir, [
				'plan.ttufx',
				'--presentation',
				'--format',
				'svg',
				'--out',
				'slides',
			])
			expect(run.code, run.stdout + run.stderr).toBe(0)
			const slide = (n: number) => readFile(join(dir, 'slides', `slide-0${n}.svg`))
			const [one, two, three] = [await slide(1), await slide(2), await slide(3)]
			expect(one.toString('utf8')).toContain('One')
			expect(two.toString('utf8')).not.toMatch(/One|Three/)
			expect(three.toString('utf8')).toContain('Three')
			// The Frame scope of each frame in the desktop app, its page entered first.
			const s = await start({ args: [file] })
			const [first, second] = await pageIds(s.page)
			const expected: Buffer[] = []
			for (const [page, frameId, name] of [
				[first, a, 'a.svg'],
				[first, b, 'b.svg'],
				[second, c, 'c.svg'],
			] as const) {
				await switchPage(s.page, page ?? '')
				const bytes = await exportFromDialog(
					s,
					join(s.dialogs.dir, name),
					{ format: 'svg' },
					frameId ?? '',
				)
				expected.push(Buffer.from(bytes))
			}
			expect(one.equals(expected[0] ?? Buffer.alloc(0))).toBe(true)
			expect(two.equals(expected[1] ?? Buffer.alloc(0))).toBe(true)
			expect(three.equals(expected[2] ?? Buffer.alloc(0))).toBe(true)
		} finally {
			await remove()
		}
	})
})

desktop.describe('Render starts from the choices of the Export dialog', () => {
	desktop.beforeAll(() => buildCli())

	desktop('The recorded choices are the defaults', async ({ start }) => {
		desktop.setTimeout(180_000)
		const { dir, remove } = await folder('recorded')
		try {
			const file = cliDocument(dir, [{ op: 'create', kind: 'postIt', text: 'Hello' }])
			// The command language records no export choice: the dialog records x4 and the
			// Background off, and the file is saved in place.
			const s = await start({ args: [file] })
			const before = await readFile(file)
			const dialog = await exportFromDialog(s, join(s.dialogs.dir, 'x4.png'), {
				format: 'png',
				scale: 4,
				background: false,
			})
			await press(s.page, 'save')
			await expect.poll(async () => (await readFile(file)).equals(before)).toBe(false)
			const saved = await readFile(file)
			const run = await render(dir, ['plan.ttufx', '--page', '1', '--out', 'page.png'])
			expect(run.code, run.stdout + run.stderr).toBe(0)
			const bytes = new Uint8Array(await readFile(join(dir, 'page.png')))
			expect(pngSize(bytes)).toEqual(pngSize(dialog))
			const [corner] = await pixelsOf(s.page, bytes, [{ x: 0, y: 0 }])
			expect(corner?.a).toBe(0)
			expect((await readFile(file)).equals(saved)).toBe(true)
		} finally {
			await remove()
		}
	})

	desktop('The options replace the defaults', async ({ start }) => {
		desktop.setTimeout(180_000)
		const { dir, remove } = await folder('options')
		try {
			cliDocument(dir, [{ op: 'create', kind: 'postIt', text: 'Hello' }])
			const one = await render(dir, [
				'plan.ttufx',
				'--page',
				'1',
				'--scale',
				'1',
				'--out',
				'x1.png',
			])
			expect(one.code, one.stdout + one.stderr).toBe(0)
			const three = await render(dir, [
				'plan.ttufx',
				'--page',
				'1',
				'--scale',
				'3',
				'--out',
				'x3.png',
			])
			expect(three.code, three.stdout + three.stderr).toBe(0)
			const bare = await render(dir, [
				'plan.ttufx',
				'--page',
				'1',
				'--no-background',
				'--out',
				'bare.png',
			])
			expect(bare.code, bare.stdout + bare.stderr).toBe(0)
			const box = pngSize(new Uint8Array(await readFile(join(dir, 'x1.png'))))
			const x3 = new Uint8Array(await readFile(join(dir, 'x3.png')))
			expect(pngSize(x3)).toEqual({ w: box.w * 3, h: box.h * 3 })
			const s = await start()
			const [corner] = await pixelsOf(s.page, x3, [{ x: 0, y: 0 }])
			expect(corner).toEqual({ r: 0xf2, g: 0xf2, b: 0xf2, a: 255 })
			const bareBytes = new Uint8Array(await readFile(join(dir, 'bare.png')))
			const [bareCorner] = await pixelsOf(s.page, bareBytes, [{ x: 0, y: 0 }])
			expect(bareCorner?.a).toBe(0)
		} finally {
			await remove()
		}
	})
})

desktop.describe('Render writes its output and nothing else', () => {
	desktop.beforeAll(() => buildCli())

	desktop('A render replaces its output and touches nothing else', async () => {
		desktop.setTimeout(120_000)
		const { dir, remove } = await folder('replaces')
		try {
			const file = cliDocument(dir, [{ op: 'create', kind: 'postIt', text: 'Hello' }])
			const before = await readFile(file)
			const first = await render(dir, ['plan.ttufx', '--page', '1', '--out', 'page.png'])
			expect(first.code, first.stdout + first.stderr).toBe(0)
			const large = pngSize(new Uint8Array(await readFile(join(dir, 'page.png'))))
			const second = await render(dir, [
				'plan.ttufx',
				'--page',
				'1',
				'--scale',
				'1',
				'--out',
				'page.png',
			])
			expect(second.code, second.stdout + second.stderr).toBe(0)
			expect((await readdir(dir)).sort()).toEqual(['page.png', 'plan.ttufx'])
			const small = pngSize(new Uint8Array(await readFile(join(dir, 'page.png'))))
			expect(small).toEqual({ w: large.w / 2, h: large.h / 2 })
			expect((await readFile(file)).equals(before)).toBe(true)
		} finally {
			await remove()
		}
	})
})

desktop.describe('The render mode is a hidden instance of its own', () => {
	desktop.beforeAll(() => buildCli())

	desktop('Desktop: the temporary profile of a render is removed', async () => {
		desktop.skip(process.platform === 'win32', 'the scenario runs on Linux and macOS')
		desktop.setTimeout(120_000)
		const { dir, remove } = await folder('profile')
		const temp = await folder('temp')
		try {
			cliDocument(dir, [{ op: 'create', kind: 'postIt', text: 'Hello' }])
			const run = await render(dir, ['plan.ttufx', '--page', '1', '--out', 'page.png'], {
				env: { ...process.env, TMPDIR: temp.dir },
			})
			expect(run.code, run.stdout + run.stderr).toBe(0)
			expect(await readdir(temp.dir)).toEqual([])
		} finally {
			await remove()
			await temp.remove()
		}
	})
})

desktop.describe('The render mode ends with a documented status', () => {
	desktop.beforeAll(() => buildCli())

	desktop('Desktop: a PNG too large is reported', async () => {
		desktop.setTimeout(120_000)
		const { dir, remove } = await folder('too-large')
		try {
			// Two Post-its of 200 at the corners of a box of 4 936 by 2 936: with the margin of 32 on
			// each side, the export box is 5 000 by 3 000 units, 20 000 pixels wide at x4.
			cliDocument(dir, [
				{ op: 'create', kind: 'postIt', text: 'A', at: { x: 0, y: 0 } },
				{ op: 'create', kind: 'postIt', text: 'B', at: { x: 4736, y: 2736 } },
			])
			const run = await render(dir, [
				'plan.ttufx',
				'--page',
				'1',
				'--scale',
				'4',
				'--out',
				'page.png',
				'--json',
			])
			expect(run.code, run.stdout + run.stderr).toBe(1)
			expect((jsonOf(run).error as { code: string }).code).toBe('tooLarge')
			expect(await readdir(dir)).toEqual(['plan.ttufx'])
		} finally {
			await remove()
		}
	})
})

/** What a render must leave as it was in the running app (spec `agent-cli`, "Render works while the app is open"). */
async function runningState(s: Session) {
	const recent = await readFile(join(s.userData, RECENT_FILE)).catch(() => null)
	return {
		windows: s.app.windows().length,
		focused: await s.app.evaluate(
			({ BrowserWindow }) => BrowserWindow.getFocusedWindow()?.id ?? null,
		),
		document: await readDocument(s.page),
		history: await readHistory(s.page),
		secondLaunches: await s.app.evaluate(
			() => (globalThis as { __secondLaunches?: number }).__secondLaunches ?? 0,
		),
		recent: recent === null ? null : recent.toString('base64'),
	}
}

/** Opens `file` in the desktop app, focused, counting the second launches it receives. */
async function openRunning(
	start: (opts?: { args?: string[] }) => Promise<Session>,
	file: string,
): Promise<Session> {
	const s = await start({ args: [file] })
	await s.app.evaluate(({ app }) => {
		const shared = globalThis as { __secondLaunches?: number }
		shared.__secondLaunches = 0
		app.on('second-instance', () => {
			shared.__secondLaunches = (shared.__secondLaunches ?? 0) + 1
		})
	})
	await focusWindow(s.app, s.page)
	// The recent files of the launch are written before the state is read.
	await expect.poll(async () => (await readdir(s.userData)).includes(RECENT_FILE)).toBe(true)
	return s
}

desktop.describe('Render works while the app is open', () => {
	desktop.beforeAll(() => buildCli())

	desktop('A render beside an open window', async ({ start }) => {
		desktop.setTimeout(120_000)
		const { dir, remove } = await folder('beside')
		try {
			const file = cliDocument(dir, [{ op: 'create', kind: 'postIt', text: 'Hello' }])
			const s = await openRunning(start, file)
			const before = await runningState(s)
			const run = await render(dir, ['plan.ttufx', '--page', '1', '--out', 'page.png'])
			expect(run.code, run.stdout + run.stderr).toBe(0)
			const bytes = new Uint8Array(await readFile(join(dir, 'page.png')))
			expect([...bytes.slice(0, 8)]).toEqual(PNG_SIGNATURE)
			expect(await runningState(s)).toEqual(before)
			expect(before.windows).toBe(1)
		} finally {
			await remove()
		}
	})
})

desktop.describe('The render mode is a hidden instance of its own', () => {
	desktop.beforeAll(() => buildCli())

	desktop('Desktop: a render does not reach the running instance', async ({ start }) => {
		desktop.setTimeout(120_000)
		const { dir, remove } = await folder('second-start')
		try {
			const file = cliDocument(dir, [{ op: 'create', kind: 'postIt', text: 'Hello' }])
			const described = JSON.parse(ttufxOk(dir, ['describe', 'plan.ttufx', '--json']).stdout)
			const pageId = (described.pages as { id: string }[])[0]?.id
			const s = await openRunning(start, file)
			const before = await runningState(s)
			const out = join(dir, 'page.png')
			const request = encodeRequest({
				version: 1,
				file,
				out,
				target: { page: pageId },
				format: 'png',
			})
			// The second start runs on the user data folder of the running app, as a second launch of
			// the same app does.
			const run = await runShell([`--render=${request}`], {
				cwd: dir,
				userData: s.userData,
				limit: 60_000,
			})
			expect(run.code, run.stderr).toBe(0)
			const bytes = new Uint8Array(await readFile(out))
			expect([...bytes.slice(0, 8)]).toEqual(PNG_SIGNATURE)
			expect(await runningState(s)).toEqual(before)
		} finally {
			await remove()
		}
	})
})
