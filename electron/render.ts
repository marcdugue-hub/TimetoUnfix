import { isAbsolute } from 'node:path'
import type { RenderResult } from './ipc'

/**
 * The render mode of the shell (change `agent-render`), its pure parts: the request `ttufx`
 * passes, the options of the hidden window, the request filter, the exit statuses and the names
 * of the slide files. Unit-tested without Electron.
 */

/** The target of a render, by the ids of the document (no path: the page sees it). */
export type RenderTarget =
	| { type: 'page'; pageId: string }
	| { type: 'frame'; frameId: string }
	| { type: 'selection'; ids: string[] }
	| { type: 'presentation' }

/** The job the page of a render window gets (design D5): no path, no file name. */
export interface RenderJob {
	target: RenderTarget
	format: 'png' | 'svg' | 'pdf'
	scale?: 1 | 2 | 3 | 4
	background?: boolean
}

/** A request once checked: the paths stay in the shell, the job goes to the page. */
export interface RenderRequest {
	file: string
	out: string
	job: RenderJob
}

/** The causes of the end of a render (design D7). */
export type RenderCause =
	| 'written'
	| 'malformed'
	| 'invalidFile'
	| 'unknownTarget'
	| 'tooLarge'
	| 'nothingToExport'
	| 'unwritable'
	| 'failed'

/** The most ids a selection of a request may name. */
export const MAX_RENDER_IDS = 10_000

/** The switch of the render mode. */
export const RENDER_SWITCH = '--render='

/** The request of a launch (`--render=<request>`), or nothing for every other launch. */
export function renderArgument(argv: readonly string[]): string | undefined {
	const arg = argv.find((a) => a.startsWith(RENDER_SWITCH))
	return arg === undefined ? undefined : arg.slice(RENDER_SWITCH.length)
}

/** True for an absolute path of this system. */
function absolute(value: unknown): value is string {
	return typeof value === 'string' && value.length > 0 && isAbsolute(value)
}

function id(value: unknown): value is string {
	return typeof value === 'string' && value.length > 0
}

/** The target of a request (design D2): exactly one kind. */
function parseTarget(value: unknown): RenderTarget | null {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
	const keys = Object.keys(value)
	if (keys.length !== 1) return null
	const v = value as Record<string, unknown>
	if (id(v.page)) return { type: 'page', pageId: v.page }
	if (id(v.frame)) return { type: 'frame', frameId: v.frame }
	if (v.presentation === true) return { type: 'presentation' }
	const ids = v.selection
	if (
		Array.isArray(ids) &&
		ids.length > 0 &&
		ids.length <= MAX_RENDER_IDS &&
		ids.every((i) => id(i))
	) {
		return { type: 'selection', ids: [...ids] as string[] }
	}
	return null
}

/**
 * The request `ttufx` passes (design D2): base64 of a JSON object, version 1, absolute paths, a
 * known format, a scale from 1 to 4, exactly one kind of target. Anything else is null.
 */
export function parseRenderRequest(raw: string): RenderRequest | null {
	if (raw.length === 0 || raw.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(raw)) return null
	let value: unknown
	try {
		value = JSON.parse(Buffer.from(raw, 'base64').toString('utf8'))
	} catch {
		return null
	}
	if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
	const v = value as Record<string, unknown>
	if (v.version !== 1 || !absolute(v.file) || !absolute(v.out)) return null
	const format = v.format
	if (format !== 'png' && format !== 'svg' && format !== 'pdf') return null
	const target = parseTarget(v.target)
	if (!target) return null
	const job: RenderJob = { target, format }
	if (v.scale !== undefined) {
		if (v.scale !== 1 && v.scale !== 2 && v.scale !== 3 && v.scale !== 4) return null
		job.scale = v.scale
	}
	if (v.background !== undefined) {
		if (typeof v.background !== 'boolean') return null
		job.background = v.background
	}
	return { file: v.file, out: v.out, job }
}

/**
 * The options of the render window (design D4): never shown, out of the taskbar, not focusable,
 * painting while hidden and not throttled, with the preload and the isolation of every window.
 */
export function renderWindowOptions(preload: string) {
	return {
		show: false,
		skipTaskbar: true,
		focusable: false,
		paintWhenInitiallyHidden: true,
		width: 1280,
		height: 800,
		webPreferences: {
			preload,
			contextIsolation: true,
			sandbox: true,
			nodeIntegration: false,
			webSecurity: true,
			backgroundThrottling: false,
		},
	}
}

/** The activation policy of the render mode: on macOS no Dock icon and no menu bar. */
export function renderActivation(platform: string): 'prohibited' | undefined {
	return platform === 'darwin' ? 'prohibited' : undefined
}

/** The addresses the page of a render may load: its own, its blobs and `data:` (design D4). */
export function renderAllows(url: string): boolean {
	return url.startsWith('app://ttufx/') || url.startsWith('blob:') || url.startsWith('data:')
}

const STATUSES: Record<RenderCause, number> = {
	written: 0,
	malformed: 64,
	invalidFile: 65,
	unknownTarget: 66,
	tooLarge: 67,
	nothingToExport: 68,
	unwritable: 69,
	failed: 70,
}

/** The exit status of each cause (design D7). */
export function renderStatus(cause: RenderCause): number {
	return STATUSES[cause]
}

/** The names of the files of `count` slides (design D8), as `ttufx` reports them. */
export function slideNames(count: number, ext: string): string[] {
	const width = Math.max(2, String(count).length)
	return Array.from(
		{ length: count },
		(_, i) => `slide-${String(i + 1).padStart(width, '0')}.${ext}`,
	)
}

/**
 * The render windows of the process and their jobs (design D5): the shell answers the job of a
 * render window and takes its result once; any other window has no job and no result.
 */
export class RenderJobs<K extends object> {
	private readonly jobs = new WeakMap<K, { job: RenderJob; finish: (r: RenderResult) => void }>()

	add(key: K, job: RenderJob, finish: (result: RenderResult) => void): void {
		this.jobs.set(key, { job, finish })
	}

	/** The job of a window, `null` for a window that is not a render window. */
	jobOf(key: K): RenderJob | null {
		return this.jobs.get(key)?.job ?? null
	}

	/** True when the window is a render window: its result is handed over, once. */
	isRender(key: K): boolean {
		return this.jobs.has(key)
	}

	/** Hands the result of a render window over, once; false for any other window. */
	finish(key: K, result: RenderResult): boolean {
		const entry = this.jobs.get(key)
		if (!entry) return false
		this.jobs.delete(key)
		entry.finish(result)
		return true
	}
}
