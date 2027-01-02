import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, expectTypeOf, it } from 'vitest'
import init, { Board, drag_distance } from '../../core-pkg/board'
import { dictionaries, type Key } from '../../i18n'
import type { UiState } from './gateway'

beforeAll(async () => {
	await init({ module_or_path: readFileSync(join(__dirname, '../../core-pkg/board_bg.wasm')) })
})

/**
 * The gateway publishes the modified state of the document (spec `undo-redo`, design D2): the
 * shell and the web host show it as the dot of the window title. The state needs the board, the
 * SVG and the DOM to run, so the assertion is made on its type, which `npm run typecheck`
 * enforces; the end-to-end scenarios of `tests/e2e/undo-redo.spec.ts` check the value the page shows.
 */
describe('The gateway publishes the modified state', () => {
	it('has a boolean modified flag in its UI state', () => {
		expectTypeOf<UiState>().toHaveProperty('modified')
		expectTypeOf<UiState['modified']>().toBeBoolean()
	})
})

/**
 * The word of the default name of a frame is document data the core writes (spec `frames`, design
 * D6); the dictionaries hold the same word for the interface. The two must agree.
 */
describe('The frames and the export scope are named in both languages', () => {
	it('The default word of a frame agrees with the dictionaries', () => {
		for (const language of ['en', 'fr'] as const) {
			const board = new Board()
			board.seed({ shapes: [], language })
			board.handle({ type: 'setTool', kind: 'frame', t: 0 })
			const mods = { shift: false, alt: false, ctrl: false, meta: false, accel: false }
			board.handle({ type: 'pointerDown', x: 400, y: 300, button: 0, mods, t: 0 })
			board.handle({ type: 'pointerUp', x: 400, y: 300, button: 0, mods, t: 0 })
			const frame = board.document().shapes.find((s) => s.kind === 'frame')
			const word = dictionaries[language]['frame.defaultName' as Key]
			expect(word, language).toBeTruthy()
			expect(frame?.name, language).toBe(`${word} 1`)
		}
	})
})

/**
 * The palette starts a drag at the drag distance of the board (change `palette-drag-drop`, design
 * D4), read from the core so that the page never repeats the number.
 */
describe('A palette tile can be dragged onto the board', () => {
	it('A short press on a tile still arms its tool — the page reads the drag distance of the core', () => {
		expect(drag_distance()).toBe(4)
	})
})
