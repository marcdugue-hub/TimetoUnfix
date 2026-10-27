import { randomBytes } from 'node:crypto'
import { resolve } from 'node:path'
import type { MenuLanguage } from './labels'

/** A document as the shell hands it to a window: the bytes of a file and its name. */
export interface HandedFile {
	name: string
	bytes: Uint8Array
}

interface WindowRecord {
	path?: string
	/** The name of the file of the window, for the title when the document has none. */
	fileName?: string
	/** The title of the document as its page gave it, or `null` when it has none. */
	title?: string | null
	/**
	 * The language the document of the window records, or `null` when it records none (spec
	 * `desktop-shell`). Absent until the page has said.
	 */
	language?: MenuLanguage | null
	/**
	 * The document is modified since its last Save or Open (spec `desktop-shell`, "A modified window
	 * shows it in its title"). Absent until the page has said: absent is not modified.
	 */
	modified?: boolean
	pending?: HandedFile
}

/**
 * What the shell remembers of each window (by its `webContents`): the file it came from or was
 * last saved to, the title of its document, the language that document records, and the document
 * it was opened for until the page has pulled it. The page never sees the path.
 */
export class Windows {
	private readonly records = new WeakMap<object, WindowRecord>()
	/**
	 * The path of a file to the open window that holds it (spec `desktop-shell`, "A file is open in
	 * at most one window"; design D4). Keys are normalized with `resolve`, so two spellings of one
	 * path cannot become two keys.
	 */
	private readonly byPath = new Map<string, object>()
	/**
	 * The windows waiting for the next report of their modified state (design D7): the shell's close
	 * and quit questions press Save and wait for the page to say whether the write happened.
	 */
	private readonly waits = new WeakMap<object, (modified: boolean) => void>()
	/** The rank of each window in creation order: the quit asks for the windows in that order. */
	private readonly ranks = new WeakMap<object, number>()
	private nextRank = 0

	private record(window: object): WindowRecord {
		let record = this.records.get(window)
		if (!record) {
			record = {}
			this.records.set(window, record)
		}
		return record
	}

	pathOf(window: object): string | undefined {
		return this.records.get(window)?.path
	}

	setPath(window: object, path: string): void {
		const record = this.record(window)
		const next = resolve(path)
		if (record.path !== undefined) this.byPath.delete(resolve(record.path))
		record.path = next
		this.byPath.set(next, window)
	}

	/** The window that holds a path, or nothing when no window does (or it has closed). */
	windowForPath(path: string): object | undefined {
		return this.byPath.get(resolve(path))
	}

	/** Waits for the next report of the modified state of a window; the one wait replaces the last. */
	expectModified(window: object, resolve: (modified: boolean) => void): void {
		this.waits.set(window, resolve)
	}

	/** Resolves the wait of a window when it has one: every report of its page calls this. */
	settleModified(window: object, modified: boolean): void {
		const resolve = this.waits.get(window)
		if (!resolve) return
		this.waits.delete(window)
		resolve(modified)
	}

	/** Drops what the shell remembered of a window: called when it closes (design D4). */
	forget(window: object): void {
		const record = this.records.get(window)
		if (record?.path !== undefined) this.byPath.delete(resolve(record.path))
		this.records.delete(window)
		this.waits.delete(window)
	}

	/** The name of the file of the window, for the title it falls back to. */
	fileNameOf(window: object): string | undefined {
		return this.records.get(window)?.fileName
	}

	setFileName(window: object, name: string): void {
		this.record(window).fileName = name
	}

	/** The title of the document, or nothing when its page has not said yet. */
	titleOf(window: object): string | null | undefined {
		return this.records.get(window)?.title
	}

	setTitle(window: object, title: string | null): void {
		this.record(window).title = title
	}

	/** The language the document of the window records, or nothing when its page has not said. */
	languageOf(window: object): MenuLanguage | null | undefined {
		return this.records.get(window)?.language
	}

	/** `null` for a document that records no language, so that the menu falls back to the host. */
	setLanguage(window: object, language: MenuLanguage | null): void {
		this.record(window).language = language
	}

	/** Remembers that a window was opened now: the quit asks for the windows in this order. */
	opened(window: object): void {
		this.ranks.set(window, this.nextRank++)
	}

	/** The windows given, in the order they were opened; an unknown one goes last. */
	inOpeningOrder<T extends { webContents: object }>(windows: T[]): T[] {
		const rank = (win: T) => this.ranks.get(win.webContents) ?? Number.MAX_SAFE_INTEGER
		return [...windows].sort((a, b) => rank(a) - rank(b))
	}

	/** The modified state of the document of the window: a window that has not said is not modified. */
	modifiedOf(window: object): boolean {
		return this.records.get(window)?.modified === true
	}

	/**
	 * True when the window was opened for no document, holds no file and its page reports no
	 * modification (spec `desktop-shell`, "A file handed to the application opens in a window";
	 * design D3): such a window takes the document of a path the application is handed, instead of
	 * a second window. A window that has not reported yet counts as unmodified, as it does for the
	 * question of a close (decision 0042). A window the shell never opened is not blank.
	 */
	isBlank(window: object): boolean {
		if (!this.ranks.has(window)) return false
		const record = this.records.get(window)
		if (!record) return true
		return record.path === undefined && record.fileName === undefined && record.modified !== true
	}

	setModified(window: object, modified: boolean): void {
		this.record(window).modified = modified
	}

	/** A window opened for a document: it will pull it once, and Save writes to `path` when there is one. */
	prepare(window: object, file: HandedFile, path: string | undefined): void {
		const record = this.record(window)
		record.pending = file
		record.fileName = file.name
		if (path !== undefined) this.setPath(window, path)
	}

	/** The document the window was opened for, once; nothing for any later call. */
	pull(window: object): HandedFile | null {
		const record = this.records.get(window)
		const file = record?.pending ?? null
		if (record) record.pending = undefined
		return file
	}
}

const KEPT = 16

/**
 * What the page holds in place of a path: a token that stands for the path of a file the user
 * chose in the open dialog. A token works once (the page hands it back when it opens the file in a
 * new window), the 16 newest are kept and the older ones are forgotten: no timer.
 */
export class Tokens {
	private readonly paths = new Map<string, string>()

	constructor(private readonly random: () => string = () => randomBytes(16).toString('hex')) {}

	get size(): number {
		return this.paths.size
	}

	issue(path: string): string {
		const token = this.random()
		this.paths.set(token, path)
		while (this.paths.size > KEPT) {
			const oldest = this.paths.keys().next().value
			if (oldest === undefined) break
			this.paths.delete(oldest)
		}
		return token
	}

	take(token: string): string | undefined {
		const path = this.paths.get(token)
		this.paths.delete(token)
		return path
	}
}
