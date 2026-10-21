import { randomBytes } from 'node:crypto'

/** A document as the shell hands it to a window: the bytes of a file and its name. */
export interface HandedFile {
	name: string
	bytes: Uint8Array
}

interface WindowRecord {
	path?: string
	pending?: HandedFile
}

/**
 * What the shell remembers of each window (by its `webContents`): the file it came from or was
 * last saved to, and the document it was opened for until the page has pulled it. The page never
 * sees the path.
 */
export class Windows {
	private readonly records = new WeakMap<object, WindowRecord>()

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
		this.record(window).path = path
	}

	/** A window opened for a document: it will pull it once, and Save writes to `path` when there is one. */
	prepare(window: object, file: HandedFile, path: string | undefined): void {
		const record = this.record(window)
		record.pending = file
		record.path = path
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
