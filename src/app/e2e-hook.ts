import type { Camera, Document, HistoryCounts, Input, Pt } from '../core-pkg/board'
import type { BoardController, PerfStats } from './board/controller'

/**
 * Test-only hook. It exists only when the page is opened with `?e2e=1`. It has no dependency on
 * any engine: behavior under test is always produced by real gestures; the hook is for seeding
 * fixtures and reading state (document, history, selection, positions on screen).
 */
export interface E2EHook {
	ready: boolean
	/** Replaces the document, bypassing every rule, and resets the history and the log. */
	seed(doc: Document): void
	/** Fixture: places the camera (zoom is kept within bounds). */
	setCamera(camera: Camera): void
	readDocument(): Document
	readHistory(): HistoryCounts
	readSelection(): string[]
	readCamera(): Camera
	/** Client (viewport) position of a document point, as used by the Playwright mouse. */
	toScreen(p: Pt): Pt
	eventLog(): Input[]
	clearLog(): void
	/** Feeds recorded events to the core as they are, without recording them again. */
	replay(log: Input[]): void
	perf: { start(): void; stop(): PerfStats }
}

declare global {
	interface Window {
		__e2e?: E2EHook
	}
}

export function isE2E(): boolean {
	return new URLSearchParams(window.location.search).has('e2e')
}

export function exposeE2E(c: BoardController): void {
	if (!isE2E()) return
	window.__e2e = {
		ready: true,
		seed: (doc) => c.seed(doc),
		setCamera: (camera) => c.setCamera(camera),
		readDocument: () => c.board.document(),
		readHistory: () => c.board.history(),
		readSelection: () => c.board.selection(),
		readCamera: () => c.board.camera(),
		toScreen: (p) => c.toClient(c.board.to_screen(p.x, p.y)),
		eventLog: () => c.eventLog(),
		clearLog: () => c.clearLog(),
		replay: (log) => c.replay(log),
		perf: { start: () => c.startPerf(), stop: () => c.stopPerf() },
	}
}
