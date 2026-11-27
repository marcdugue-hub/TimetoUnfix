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

export function parseRenderRequest(_raw: string): RenderRequest | null {
	throw new Error('not implemented')
}

export function renderWindowOptions(_preload: string): {
	show: boolean
	skipTaskbar: boolean
	focusable: boolean
	paintWhenInitiallyHidden: boolean
	width: number
	height: number
	webPreferences: {
		preload: string
		contextIsolation: boolean
		sandbox: boolean
		nodeIntegration: boolean
		webSecurity: boolean
		backgroundThrottling: boolean
	}
} {
	throw new Error('not implemented')
}

export function renderActivation(_platform: string): 'prohibited' | undefined {
	throw new Error('not implemented')
}

export function renderAllows(_url: string): boolean {
	throw new Error('not implemented')
}

export function renderStatus(_cause: RenderCause): number {
	throw new Error('not implemented')
}

export function slideNames(_count: number, _ext: string): string[] {
	throw new Error('not implemented')
}
