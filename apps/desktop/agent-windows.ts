/**
 * The document windows as the live mode names them (change `agent-mcp`, design D4): an id given
 * at creation for the life of the window (`w1`, `w2`, …), and the front window, the one that last
 * had the focus, else the most recent one. Generic over the window, so that it is tested without
 * Electron.
 */

/** A window as `list_windows` answers it. */
export interface AgentWindowInfo {
	id: string
	title: string
	modified: boolean
	front: boolean
}

export interface AgentWindowsOptions<W> {
	alive(win: W): boolean
	/** The title of the window, the modified dot included. */
	title(win: W): string
	modified(win: W): boolean
}

export class AgentWindows<W> {
	private readonly ids = new Map<W, string>()
	private next = 1
	private last: W | undefined

	constructor(private readonly options: AgentWindowsOptions<W>) {}

	opened(win: W): void {
		this.ids.set(win, `w${this.next++}`)
	}

	focused(win: W): void {
		if (this.ids.has(win)) this.last = win
	}

	/** The live windows in creation order. */
	private alive(): W[] {
		for (const win of [...this.ids.keys()]) {
			if (!this.options.alive(win)) this.ids.delete(win)
		}
		return [...this.ids.keys()]
	}

	/** The front document window, or undefined when there is none. */
	front(): W | undefined {
		const all = this.alive()
		if (this.last !== undefined && all.includes(this.last)) return this.last
		return all.at(-1)
	}

	/** The window of an id, or undefined. */
	byId(id: string): W | undefined {
		return this.alive().find((win) => this.ids.get(win) === id)
	}

	idOf(win: W): string | undefined {
		return this.ids.get(win)
	}

	list(): AgentWindowInfo[] {
		const front = this.front()
		return this.alive().map((win) => ({
			id: this.ids.get(win) ?? '',
			title: this.options.title(win).replace(/^• /, ''),
			modified: this.options.modified(win),
			front: win === front,
		}))
	}
}
