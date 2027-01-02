import { expect, test } from '@playwright/test'
import type { Description, Element } from '../../apps/editor/src/core-pkg/board'
import { expectDrawnAsDocument, openEditor, openFile, readHistory, readShapes } from './helpers'
import { buildCli, readBytes, tempDir, ttufxOk } from './helpers/cli'

/** Ten lines of text, each long enough to wrap in a Post-it at the smallest font. */
const TEN_LINES = Array.from(
	{ length: 10 },
	(_, i) =>
		`Line ${i + 1} of a note written by the command line, long enough to wrap several times in the box of a Post-it`,
).join('\n')

/** The Base "Acme" with two Crews (`docs/business_needs/unfix/03-crews.md`), and a Post-it of ten lines. */
const COMMANDS = [
	{
		op: 'create',
		kind: 'base',
		label: 'Acme',
		children: [
			{ kind: 'crewBar', label: 'Checkout' },
			{ kind: 'crewPlatform', label: 'Payments' },
		],
	},
	{ op: 'create', kind: 'postIt', text: TEN_LINES },
]

/** The page title of the web build when the document is not modified (spec `undo-redo`). */
const CLEAR = 'TimeToUnfix'

test.beforeAll(() => {
	// The first build of the crate takes a while; later ones are no-ops.
	test.setTimeout(600_000)
	buildCli()
})

test.describe('A file written by the command line opens in the app', () => {
	test('A file written by ttufx opens with its elements drawn', async ({ page }) => {
		const { dir, remove } = tempDir()
		try {
			ttufxOk(dir, ['new', 'plan.ttufx'])
			ttufxOk(dir, ['apply', 'plan.ttufx', '-'], COMMANDS.map((c) => JSON.stringify(c)).join('\n'))
			const description = JSON.parse(
				ttufxOk(dir, ['describe', 'plan.ttufx', '--json']).stdout,
			) as Description
			const [base, note] = description.pages[0]?.elements ?? []
			const elements: Element[] = [base as Element, ...(base?.children ?? []), note as Element]
			expect(elements.map((e) => e?.kind)).toEqual(['base', 'crewBar', 'crewPlatform', 'postIt'])

			await openEditor(page)
			const opened = await openFile(page, readBytes(dir, 'plan.ttufx'))
			// The Base and the two Crews at the boxes the document gives, drawn there.
			const shapes = await readShapes(opened)
			for (const e of elements.slice(0, 3)) {
				const shape = shapes.find((s) => s.id === e.id)
				expect(shape, e.id).toBeDefined()
				expect({ x: shape?.x, y: shape?.y, w: shape?.w, h: shape?.h }).toEqual(e.bounds)
				await expect(opened.getByTestId(`shape-${e.id}`)).toBeVisible()
			}
			// The Post-it as high as its text needs, laid out by the page.
			const postIt = note as Element
			await expect
				.poll(async () => (await readShapes(opened)).find((s) => s.id === postIt.id)?.h ?? 0)
				.toBeGreaterThan(postIt.bounds.h)
			await expectDrawnAsDocument(opened)
			expect(await readHistory(opened)).toEqual({ undo: 0, redo: 0 })
			expect(await opened.title()).toBe(CLEAR)
		} finally {
			remove()
		}
	})
})
