import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Document } from '../src/core-pkg/board'
import {
	BASES_ONLY,
	click,
	drag,
	dragShapeBy,
	eventLog,
	leftOf,
	moveTo,
	openEditor,
	press,
	pressEscape,
	readCamera,
	readDocument,
	readHistory,
	readShape,
	redo,
	release,
	seed,
	selectedIds,
	undo,
	WORLD,
	wheel,
} from './helpers'

/**
 * Parity fixtures shared with `crates/board-core/tests/replay.rs`. A fixture is a real session
 * recorded in the browser: starting document, raw input events, and the end state. Regenerate
 * with `UPDATE_FIXTURES=1 npx playwright test e2e/replay-fixtures.spec.ts --project=chromium`.
 */
const DIR = fileURLToPath(new URL('../crates/board-core/tests/fixtures/', import.meta.url))
const UPDATE = process.env.UPDATE_FIXTURES === '1'

const A_OUTLINE = { x: 100, y: 200 }
const B_OUTLINE = { x: 500, y: 200 }
const C_OUTLINE = { x: 100, y: 500 }

interface Session {
	name: string
	document: Document
	play(page: Page): Promise<void>
}

const SESSIONS: Session[] = [
	{
		name: 'stopped-drag',
		document: BASES_ONLY,
		play: (page) => drag(page, A_OUTLINE, B_OUTLINE),
	},
	{
		name: 'full-session',
		document: WORLD,
		async play(page) {
			await drag(page, A_OUTLINE, B_OUTLINE)
			await press(page, B_OUTLINE)
			await moveTo(page, { x: 560, y: 240 })
			await pressEscape(page)
			await release(page)
			await wheel(page, { x: 400, y: 300 }, { y: 80 })
			await wheel(page, { x: 200, y: 200 }, { y: -100 }, { ctrl: true })
			await click(page, C_OUTLINE)
			await click(page, B_OUTLINE, { shift: true })
			await dragShapeBy(page, 'C', { x: 20, y: 10 }, C_OUTLINE)
			await page.getByTestId('non-overlap-switch').click()
			await drag(page, leftOf(await readShape(page, 'A')), {
				x: leftOf(await readShape(page, 'A')).x + 150,
				y: 200,
			})
			await undo(page)
			await undo(page)
			await redo(page)
		},
	},
]

/**
 * Same structure and same non-numeric values, numbers within `tolerance`. Engines hand the page
 * slightly different pointer coordinates (WebKit rounds fractional client positions), so two real
 * sessions never end on the same bits; only a replay of the same events must.
 */
function sameWithin(a: unknown, b: unknown, tolerance: number, path = 'state'): string[] {
	if (typeof a === 'number' && typeof b === 'number') {
		return Math.abs(a - b) <= tolerance ? [] : [`${path}: ${a} vs ${b}`]
	}
	if (Array.isArray(a) && Array.isArray(b)) {
		if (a.length !== b.length) return [`${path}: length ${a.length} vs ${b.length}`]
		return a.flatMap((v, i) => sameWithin(v, b[i], tolerance, `${path}[${i}]`))
	}
	if (a && b && typeof a === 'object' && typeof b === 'object') {
		const keys = new Set([...Object.keys(a), ...Object.keys(b)])
		return [...keys].flatMap((k) =>
			sameWithin(
				(a as Record<string, unknown>)[k],
				(b as Record<string, unknown>)[k],
				tolerance,
				`${path}.${k}`,
			),
		)
	}
	return Object.is(a, b) ? [] : [`${path}: ${String(a)} vs ${String(b)}`]
}

/**
 * A fixture recorded before a field joined the document does not hold it, and the core reads it
 * with the default of that field. The comparison does the same, so that old fixtures stay valid
 * without being regenerated (foundations, design D3).
 */
function withDefaults<T extends { document: Document }>(state: T): T {
	return { ...state, document: { nextId: 0, assets: [], ...state.document } }
}

async function endState(page: Page) {
	return {
		document: await readDocument(page),
		history: await readHistory(page),
		selection: await selectedIds(page),
		camera: await readCamera(page),
	}
}

test.describe('Deterministic gesture replay', () => {
	test('Replay runs without a browser', async ({ page }) => {
		for (const session of SESSIONS) {
			await openEditor(page)
			await seed(page, session.document)
			await session.play(page)
			const recorded = {
				name: session.name,
				document: session.document,
				log: await eventLog(page),
				expected: await endState(page),
			}
			const file = `${DIR}${session.name}.json`
			if (UPDATE) {
				mkdirSync(DIR, { recursive: true })
				writeFileSync(file, `${JSON.stringify(recorded, null, 2)}\n`)
				continue
			}
			const committed = JSON.parse(readFileSync(file, 'utf8')) as typeof recorded
			committed.expected = withDefaults(committed.expected)

			// The same real gestures still end where the committed session ended, up to the pointer
			// coordinates the engine hands over (one document unit).
			expect(
				sameWithin(recorded.expected, committed.expected, 1),
				`${session.name}: live session`,
			).toEqual([])

			// The committed events, replayed in a fresh page, reproduce it exactly.
			await page.reload()
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await seed(page, committed.document)
			await page.evaluate((log) => window.__e2e?.replay(log), committed.log)
			expect(await endState(page), `${session.name}: replayed`).toEqual(committed.expected)
		}
	})
})
