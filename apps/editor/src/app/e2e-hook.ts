import type {
	Camera,
	CommandOutcome,
	Description,
	Document,
	HistoryCounts,
	Input,
	KindInfo,
	Patch,
	Pt,
	ShapeDef,
} from '../core-pkg/board'
import type { BoardGateway, PerfStats } from './board/gateway'
import type { LaserReadout } from './laser/LaserPointer'
import type { PresentationReadout } from './presentation/mode'

/**
 * Test-only hook. It exists only when the page is opened with `?e2e=1`. It has no dependency on
 * any engine: behavior under test is always produced by real gestures; the hook is for seeding
 * fixtures and reading state (document, history, selection, positions on screen).
 */
export interface E2EHook {
	ready: boolean
	/** How many times the board page rendered so far (change `online-pan-fluidity`, design D5). */
	renders(): number
	/** Replaces the document, bypassing every rule, and resets the history and the log. */
	seed(doc: Document): void
	/** Fixture: places the camera (zoom is kept within bounds). */
	setCamera(camera: Camera): void
	readDocument(): Document
	readHistory(): HistoryCounts
	readSelection(): string[]
	readCamera(): Camera
	/** The table of shape definitions the board loaded, as the palette and the toolbars see it. */
	definitions(): readonly ShapeDef[]
	/** The id of the shape open for editing, or null. */
	readEditing(): string | null
	/** What the open text editor has selected, as the editor itself holds it. */
	readEditorSelection(): { from: number; to: number; text: string } | null
	/**
	 * The font size a text would get in a box of a kind that carries text, computed afresh, in the
	 * font it names (an absent or unknown key is the system font).
	 */
	fit(
		kind: string,
		text: string,
		w: number,
		h: number,
		font?: string,
		box?: { x: number; y: number; w: number; h: number },
	): number | null
	/** Client (viewport) position of a document point, as used by the Playwright mouse. */
	toScreen(p: Pt): Pt
	/** Adds an asset to the session (no shape uses it yet) and returns its identity. */
	seedAsset(mime: string, bytes: number[]): string
	/** The assets of the session with their bytes. */
	readAssets(): { id: string; mime: string; bytes: number[] }[]
	/** How many opened files the core has answered, so that a test can wait for an Open. */
	openCount(): number
	/** How many imports of images have ended (placed, refused or canceled). */
	importCount(): number
	/** The laser pointer mode: its state, the live trail points and the live rings, never a pixel. */
	laser(): LaserReadout
	eventLog(): Input[]
	clearLog(): void
	/**
	 * The patches of the deltas since the last seed or `clearLog` (change `shape-patches`, design
	 * D8), in order.
	 */
	patches(): Patch[]
	/** Applies a remote patch numbered `seq` (design D8): one recorded input, no undo step. */
	applyPatch(patch: Patch, seq: number): void
	/** Feeds recorded events to the core as they are, without recording them again. */
	replay(log: Input[]): void
	perf: { start(): void; stop(): PerfStats }
	/**
	 * The pages of the document, in order, and the current page (change `pages-model`). The six
	 * operations below are the recorded inputs of the gateway: the controls belong to `pages-ui`.
	 */
	pages(): {
		pages: { id: string; name: string; background?: string; backgroundSlot?: number }[]
		current: string
	}
	createPage(name?: string): void
	renamePage(id: string, name: string): void
	deletePage(id: string): void
	duplicatePage(id: string, name?: string): void
	reorderPage(id: string, index: number): void
	switchPage(id: string): void
	/**
	 * The running presentation (change `presentation-mode`, design D18): its state, the slide shown,
	 * the view of the screen (not the camera of the editor) and the counts of the highlighter.
	 */
	presentation(): PresentationReadout
	/**
	 * Applies a command of the command language through the gateway (change `agent-commands`,
	 * design D14): a JSON text or an object, one recorded input and one undo step, or an error.
	 */
	command(json: string | object): Promise<CommandOutcome>
	/** The document as a tree an agent reads, with the warnings. */
	describe(): Description
	/** The document as a short indented text. */
	describeText(): string
	/** The vocabulary of the command language. */
	kinds(): KindInfo[]
	/** The JSON Schema of the commands, as a text. */
	commandSchema(): string
}

declare global {
	interface Window {
		__e2e?: E2EHook
	}
}

export function isE2E(): boolean {
	return new URLSearchParams(window.location.search).has('e2e')
}

/**
 * True when the page runs the production start under the test hook: `?e2e=1&starter=1`. The hook
 * alone keeps the empty start every existing test relies on (change `starter-board`, design D4);
 * without the hook the production start is the default and the flag has no effect.
 */
export function starterRequested(search: string): boolean {
	const params = new URLSearchParams(search)
	return params.has('e2e') && params.has('starter')
}

export function isStarterRequested(): boolean {
	return starterRequested(window.location.search)
}

export function exposeE2E(
	c: BoardGateway,
	laser: () => LaserReadout,
	presentation: () => PresentationReadout,
	renders: () => number,
): void {
	if (!isE2E()) return
	window.__e2e = {
		ready: true,
		renders,
		seed: (doc) => c.seed(doc),
		setCamera: (camera) => c.setCamera(camera),
		readDocument: () => c.board.document(),
		readHistory: () => c.board.history(),
		readSelection: () => c.board.selection(),
		readCamera: () => c.board.camera(),
		definitions: () => c.definitions,
		readEditing: () => c.editing(),
		readEditorSelection: () => c.editorSelection(),
		fit: (kind, text, w, h, font, box) => c.fitFor(kind, text, w, h, font, box) ?? null,
		toScreen: (p) => c.toClient(c.board.to_screen(p.x, p.y)),
		seedAsset: (mime, bytes) => c.board.add_asset(mime, new Uint8Array(bytes)),
		readAssets: () =>
			(c.board.document().assets ?? []).map((a) => ({
				id: a.id,
				mime: a.mime,
				bytes: Array.from(c.board.asset(a.id) ?? []),
			})),
		openCount: () => c.openCount(),
		importCount: () => c.importCount(),
		laser,
		eventLog: () => c.eventLog(),
		clearLog: () => c.clearLog(),
		patches: () => c.patches(),
		applyPatch: (patch, seq) => c.applyPatch(patch, seq),
		replay: (log) => c.replay(log),
		perf: { start: () => c.startPerf(), stop: () => c.stopPerf() },
		pages: () => ({
			pages: c.pages().map((p) => ({
				id: p.id,
				name: p.name,
				...(p.background ? { background: p.background } : {}),
				...(p.backgroundSlot ? { backgroundSlot: p.backgroundSlot } : {}),
			})),
			current: c.currentPage(),
		}),
		createPage: (name) => c.createPage(name),
		renamePage: (id, name) => c.renamePage(id, name),
		deletePage: (id) => c.deletePage(id),
		duplicatePage: (id, name) => c.duplicatePage(id, name),
		reorderPage: (id, index) => c.reorderPage(id, index),
		switchPage: (id) => c.switchPage(id),
		presentation,
		command: (json) => c.applyCommand(json),
		describe: () => c.describe(),
		describeText: () => c.describeText(),
		kinds: () => c.kinds(),
		commandSchema: () => c.commandSchema(),
	}
}
