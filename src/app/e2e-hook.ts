import type { Editor } from 'tldraw'
import { withoutNonOverlap } from '../spike/nonOverlap'

/**
 * Test-only hook. It exists only when the page is opened with `?e2e=1`.
 * Behavior under test is always produced by real gestures; the hook is for
 * seeding fixtures and reading state (positions, parents, layer order, font size).
 */
export interface E2EHook {
	ready: boolean
	editor: Editor
	/** Runs `fn` with the Base non-overlap rule suspended: fixtures only. */
	bypass<T>(fn: () => T): T
}

declare global {
	interface Window {
		__e2e?: E2EHook
	}
}

export function isE2E(): boolean {
	return new URLSearchParams(window.location.search).has('e2e')
}

export function exposeE2E(editor: Editor): void {
	if (!isE2E()) return
	window.__e2e = { ready: true, editor, bypass: withoutNonOverlap }
}
