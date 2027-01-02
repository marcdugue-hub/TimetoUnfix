import type { Page } from '@playwright/test'
import type { Fragment } from '../../../apps/editor/src/core-pkg/board'
import { modifier } from './gestures'
import { importDone, importsSoFar, type PickedFile } from './images'

/** The clipboard shortcuts, as the user presses them: Cmd on macOS, Ctrl elsewhere. */
async function accel(page: Page, key: string): Promise<void> {
	await page.keyboard.press(`${await modifier(page)}+${key}`)
}

export const duplicateShortcut = (page: Page) => accel(page, 'd')
export const copyShortcut = (page: Page) => accel(page, 'c')
export const cutShortcut = (page: Page) => accel(page, 'x')
export const pasteShortcut = (page: Page) => accel(page, 'v')
export const saveShortcut = (page: Page) => accel(page, 's')
export const openShortcut = (page: Page) => accel(page, 'o')

declare global {
	interface Window {
		__clip?: { copied: string | null; events: string[]; keys: string[] }
	}
}

/**
 * Starts recording what the page writes on the clipboard at each copy or cut, and the key events
 * the page leaves for the browser. The listener sits on the window, after the page's own.
 */
export async function watchClipboard(page: Page): Promise<void> {
	await page.evaluate(() => {
		const clip = { copied: null as string | null, events: [] as string[], keys: [] as string[] }
		window.__clip = clip
		window.addEventListener('keydown', (e) => {
			clip.keys.push(`${e.key.toLowerCase()}:${e.defaultPrevented ? 'canceled' : 'open'}`)
		})
		for (const type of ['copy', 'cut'] as const) {
			window.addEventListener(type, (e) => {
				clip.events.push(`${type}:${e.defaultPrevented ? 'canceled' : 'open'}`)
				const text = (e as ClipboardEvent).clipboardData?.getData('text/plain')
				if (text) clip.copied = text
			})
		}
	})
}

/** The text of the last copy or cut the page wrote, or null. */
export async function copiedText(page: Page): Promise<string | null> {
	return page.evaluate(() => window.__clip?.copied ?? null)
}

/** The fragment the last copy or cut wrote, read from the text, or null when it is not one. */
export async function copiedFragment(page: Page): Promise<Fragment | null> {
	const text = await copiedText(page)
	if (text === null) return null
	try {
		const parsed = JSON.parse(text) as { shapes?: Fragment['shapes']; groups?: Fragment['groups'] }
		return parsed.shapes ? { shapes: parsed.shapes, groups: parsed.groups ?? [] } : null
	} catch {
		return null
	}
}

/**
 * The version-1 text of a copy of this application, for the shapes a test chooses: the shape of
 * the clipboard the application writes, without a document and without a group unless given.
 */
export function copyTextOf(shapes: Fragment['shapes'], groups?: Fragment['groups']): string {
	return JSON.stringify({
		ttufx: 'clipboard',
		version: 1,
		shapes,
		...(groups && groups.length > 0 ? { groups } : {}),
	})
}

/**
 * Pastes a text that never went through the system clipboard: a paste event that carries it, as
 * the browser raises it for the paste shortcut. For the texts a test must choose.
 */
export async function pasteText(page: Page, text: string): Promise<void> {
	await page.evaluate((t) => {
		const data = new DataTransfer()
		data.setData('text/plain', t)
		const event = new ClipboardEvent('paste', {
			clipboardData: data,
			bubbles: true,
			cancelable: true,
		})
		// Firefox gives a constructed paste event an empty `clipboardData` whatever the init says
		// (change `cross-browser-smoke`): the event carries the data the test chose in every browser.
		Object.defineProperty(event, 'clipboardData', { value: data })
		document.dispatchEvent(event)
	}, text)
}

/**
 * A file of the clipboard that a test builds from its size alone, for a limit: the bytes are
 * zeros, which is enough for a file that is refused before it is read.
 */
export interface SizedFile {
	name: string
	mimeType: string
	size: number
}

/** What a paste event carries: the formats and the files of a clipboard a test chooses. */
export interface PasteSpec {
	text?: string
	html?: string
	files?: (PickedFile | SizedFile)[]
}

/**
 * Raises a `paste` event that carries the formats and the files a test chooses (a screenshot, a
 * text next to a picture, HTML), as the browser raises it for the paste shortcut and the desktop
 * app for the Paste item of the Edit menu. When the paste imports pictures, waits for the import to
 * end, as a drop does (`imports: false` for a paste that must import nothing). The event is
 * raised on the document, or with `target: 'focus'` on the focused element (the text being
 * edited), as the browser does for the paste shortcut in a text. Returns whether the page canceled
 * the event, so that the browser did not also act.
 */
export async function pasteData(
	page: Page,
	spec: PasteSpec,
	options: { imports?: boolean; target?: 'document' | 'focus' } = {},
): Promise<boolean> {
	const files = spec.files ?? []
	const imports =
		(options.imports ?? true) &&
		files.some((f) => f.mimeType.toLowerCase().startsWith('image/')) &&
		!(spec.text ?? '').includes('"ttufx":"clipboard"')
	const before = await importsSoFar(page)
	const canceled = await page.evaluate(
		({ text, html, list, focus }) => {
			const data = new DataTransfer()
			if (text !== undefined) data.setData('text/plain', text)
			if (html !== undefined) data.setData('text/html', html)
			for (const f of list) {
				const bytes = f.bytes ? new Uint8Array(f.bytes) : new Uint8Array(f.size ?? 0)
				data.items.add(new File([bytes], f.name, { type: f.mimeType }))
			}
			const event = new ClipboardEvent('paste', {
				clipboardData: data,
				bubbles: true,
				cancelable: true,
			})
			const target = focus ? (document.activeElement ?? document) : document
			target.dispatchEvent(event)
			return event.defaultPrevented
		},
		{
			text: spec.text,
			html: spec.html,
			focus: options.target === 'focus',
			list: files.map((f): { name: string; mimeType: string; bytes?: number[]; size?: number } =>
				'buffer' in f
					? { name: f.name, mimeType: f.mimeType, bytes: Array.from(f.buffer) }
					: { name: f.name, mimeType: f.mimeType, size: f.size },
			),
		},
	)
	if (imports) await importDone(page, before)
	return canceled
}

/**
 * True when the page canceled the last key event of `key` that reached the window, so that the
 * browser did nothing with it. Needs `watchClipboard`.
 */
export async function keyCanceled(page: Page, key: string): Promise<boolean> {
	const seen = await page.evaluate(
		(k) => window.__clip?.keys.filter((e) => e.startsWith(`${k.toLowerCase()}:`)) ?? [],
		key,
	)
	const last = seen.at(-1)
	if (last === undefined) throw new Error(`no ${key} key event was recorded`)
	return last.endsWith(':canceled')
}
