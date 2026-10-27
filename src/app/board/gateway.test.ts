import { describe, expectTypeOf, it } from 'vitest'
import type { UiState } from './gateway'

/**
 * The gateway publishes the modified state of the document (spec `undo-redo`, design D2): the
 * shell and the web host show it as the dot of the window title. The state needs the board, the
 * SVG and the DOM to run, so the assertion is made on its type, which `npm run typecheck`
 * enforces; the end-to-end scenarios of `e2e/undo-redo.spec.ts` check the value the page shows.
 */
describe('The gateway publishes the modified state', () => {
	it('has a boolean modified flag in its UI state', () => {
		expectTypeOf<UiState>().toHaveProperty('modified')
		expectTypeOf<UiState['modified']>().toBeBoolean()
	})
})
