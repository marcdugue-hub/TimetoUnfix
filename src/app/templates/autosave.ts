/** The state of the saves of the template editor shown in its top bar. */
export type SaveStatus = 'saving' | 'saved' | 'failed'

/**
 * The saves of the template editor (change `personal-page-templates`, design D10): one second
 * after the last change, one save at a time (a change during a save runs another after it), at
 * once on `now()`. `save` answers `null` once the server kept the file, else the code of the
 * refusal; a refusal is shown and tried again at the next change or `now()` (no timed retry).
 */
export class TemplateAutosave {
	private timer: ReturnType<typeof setTimeout> | null = null
	private running = false
	private again = false

	constructor(
		private readonly save: () => Promise<string | null>,
		private readonly report: (status: SaveStatus, refusal: string | null) => void,
		private readonly delay = 1000,
	) {}

	/** The document changed: a save one second after the last change. */
	changed(): void {
		this.report('saving', null)
		if (this.timer !== null) clearTimeout(this.timer)
		this.timer = setTimeout(() => {
			this.timer = null
			void this.run()
		}, this.delay)
	}

	/** Saves at once (the Save command and its shortcut). */
	now(): Promise<void> {
		if (this.timer !== null) clearTimeout(this.timer)
		this.timer = null
		this.report('saving', null)
		return this.run()
	}

	/** Stops the pending save. */
	stop(): void {
		if (this.timer !== null) clearTimeout(this.timer)
		this.timer = null
	}

	private async run(): Promise<void> {
		if (this.running) {
			this.again = true
			return
		}
		this.running = true
		let refusal: string | null
		try {
			refusal = await this.save()
		} catch {
			refusal = 'unavailable'
		}
		this.running = false
		if (this.again) {
			this.again = false
			return this.run()
		}
		if (this.timer !== null) return
		this.report(refusal === null ? 'saved' : 'failed', refusal)
	}
}
