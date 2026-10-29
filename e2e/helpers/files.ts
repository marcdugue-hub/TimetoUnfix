import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import { strFromU8, strToU8, unzipSync, type ZipOptions, type Zippable, zipSync } from 'fflate'
import type { Document } from '../../src/core-pkg/board'
import { isMac } from './editor'

/** A fixed date, so that the archives the tests build are repeatable. */
const EPOCH = new Date(1980, 0, 1)

export interface TtufxParts {
	manifest?: Record<string, unknown>
	/** The document JSON, or raw text for a file the application must refuse. */
	document?: Document | string
	readme?: string
	/** Entries under `assets/`, by file name (for example `<sha256>.png`). */
	assets?: Record<string, Uint8Array>
	/** Entries to leave out by name. */
	omit?: string[]
}

export const NOW = '2026-03-01T10:00:00Z'

/** The manifest of a file written by this version of the format. */
export function manifestOf(overrides: Record<string, unknown> = {}): Record<string, unknown> {
	return {
		format: 'ttufx',
		formatVersion: 1,
		appVersion: 'test',
		createdAt: NOW,
		modifiedAt: NOW,
		...overrides,
	}
}

/** Lowercase hexadecimal SHA-256, the identity of an asset. */
export function sha256(bytes: Uint8Array): string {
	return createHash('sha256').update(bytes).digest('hex')
}

/** Builds a `.ttufx` archive, valid or not, from its parts. */
export function buildTtufx(parts: TtufxParts = {}): Uint8Array {
	const text = (v: unknown) => strToU8(typeof v === 'string' ? v : JSON.stringify(v))
	const entries: Record<string, Uint8Array> = {
		'manifest.json': text(parts.manifest ?? manifestOf()),
		'document.json': text(parts.document ?? { shapes: [] }),
		'README.md': text(parts.readme ?? '# README'),
	}
	for (const [name, bytes] of Object.entries(parts.assets ?? {})) entries[`assets/${name}`] = bytes
	for (const name of parts.omit ?? []) delete entries[name]
	const zippable: Zippable = {}
	for (const [name, bytes] of Object.entries(entries)) {
		zippable[name] = [bytes, { mtime: EPOCH } satisfies ZipOptions]
	}
	return zipSync(zippable)
}

export interface TtufxContent {
	/** Names of the archive entries, in archive order. */
	names: string[]
	manifest: Record<string, unknown>
	document: Document
	readme: string
	assets: Record<string, Uint8Array>
}

/** Reads a `.ttufx` archive the way any other tool would. */
export function readTtufx(bytes: Uint8Array): TtufxContent {
	const files = unzipSync(bytes)
	const names = Object.keys(files)
	const get = (name: string) => files[name] ?? new Uint8Array()
	const assets: Record<string, Uint8Array> = {}
	for (const name of names) if (name.startsWith('assets/')) assets[name.slice(7)] = get(name)
	return {
		names,
		manifest: JSON.parse(strFromU8(get('manifest.json'))),
		document: JSON.parse(strFromU8(get('document.json'))),
		readme: strFromU8(get('README.md')),
		assets,
	}
}

/** How a test asks for the Open command: the toolbar button, or the keyboard shortcut. */
export type OpenVia = 'button' | 'keyboard'

async function chooseFile(
	page: Page,
	bytes: Uint8Array,
	name: string,
	via: OpenVia,
): Promise<void> {
	const chooser = page.waitForEvent('filechooser')
	if (via === 'button') await page.getByTestId('open-button').click()
	else await page.keyboard.press(`${(await isMac(page)) ? 'Meta' : 'Control'}+o`)
	await (await chooser).setFiles({
		name,
		mimeType: 'application/octet-stream',
		buffer: Buffer.from(bytes),
	})
}

/**
 * Gives a file to the application through the Open command, as the user would, and returns the
 * page of the new window that opens on it, once its board is ready. The window where the file was
 * asked for is left as it is.
 */
export async function openFile(
	page: Page,
	bytes: Uint8Array,
	name = 'plan.ttufx',
	via: OpenVia = 'button',
): Promise<Page> {
	const popup = page.waitForEvent('popup')
	await chooseFile(page, bytes, name, via)
	const opened = await popup
	await opened.waitForFunction(() => window.__e2e?.ready === true)
	return opened
}

/**
 * Gives a file that the application must refuse, and waits for the answer in the window where it
 * was asked for. No window may open: the call fails if one does.
 */
export async function openFileRefused(
	page: Page,
	bytes: Uint8Array,
	name = 'plan.ttufx',
	via: OpenVia = 'button',
): Promise<void> {
	await openFileUnanswered(page, bytes, name, via)
}

/** Asks for the Open command and cancels the file chooser; waits until the page has finished. */
export async function openFileCanceled(page: Page, via: OpenVia = 'button'): Promise<void> {
	const answered = await page.evaluate(() => window.__e2e?.openCount() ?? 0)
	const windows = page.context().pages().length
	const chooser = page.waitForEvent('filechooser')
	if (via === 'button') await page.getByTestId('open-button').click()
	else await page.keyboard.press(`${(await isMac(page)) ? 'Meta' : 'Control'}+o`)
	await (await chooser).setFiles([])
	await page.waitForFunction((n) => (window.__e2e?.openCount() ?? 0) > n, answered)
	if (page.context().pages().length !== windows) throw new Error('a window was opened')
}

/**
 * Chooses a file in the window where it was asked for and waits until the page has answered it,
 * with no window opened (the file is refused, the chooser is canceled, or the browser blocks the
 * window).
 */
export async function openFileUnanswered(
	page: Page,
	bytes: Uint8Array,
	name = 'plan.ttufx',
	via: OpenVia = 'button',
): Promise<void> {
	const answered = await page.evaluate(() => window.__e2e?.openCount() ?? 0)
	const windows = page.context().pages().length
	await chooseFile(page, bytes, name, via)
	// The page reads the file and the core answers after the chooser is done: wait for it.
	await page.waitForFunction((n) => (window.__e2e?.openCount() ?? 0) > n, answered)
	if (page.context().pages().length !== windows) throw new Error('a window was opened')
}

export interface SavedFile {
	name: string
	bytes: Uint8Array
}

/**
 * How a test asks for Save: the toolbar button, the shortcut, the Save As shortcut or the Save As
 * button of the toolbar (change `save-as-button`).
 */
export type SaveVia = OpenVia | 'saveAs' | 'saveAsButton'

/** Chooses Save, with the button or the shortcut, and captures what the host receives. */
export async function saveFile(page: Page, via: SaveVia = 'button'): Promise<SavedFile> {
	const download = page.waitForEvent('download')
	const mod = (await isMac(page)) ? 'Meta' : 'Control'
	if (via === 'button') await page.getByTestId('save-button').click()
	else if (via === 'saveAsButton') await page.getByTestId('save-as-button').click()
	else if (via === 'saveAs') await page.keyboard.press(`${mod}+Shift+s`)
	else await page.keyboard.press(`${mod}+s`)
	const d = await download
	const path = await d.path()
	return { name: d.suggestedFilename(), bytes: new Uint8Array(await readFile(path)) }
}

/** Adds an asset to the session through the test hook and returns its identity. */
export async function seedAsset(page: Page, mime: string, bytes: Uint8Array): Promise<string> {
	return page.evaluate(
		([m, b]) => {
			const hook = window.__e2e
			if (!hook) throw new Error('hook not ready')
			return hook.seedAsset(m as string, b as number[])
		},
		[mime, Array.from(bytes)] as const,
	)
}

export async function readAssets(
	page: Page,
): Promise<{ id: string; mime: string; bytes: Uint8Array }[]> {
	const assets = await page.evaluate(() => window.__e2e?.readAssets() ?? [])
	return assets.map((a) => ({ id: a.id, mime: a.mime, bytes: Uint8Array.from(a.bytes) }))
}
