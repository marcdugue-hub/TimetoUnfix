import type { ElectronApplication } from '@playwright/test'

declare global {
	var __ttufxExternal: string[] | undefined
}

export interface ExternalCalls {
	/** Every address the shell asked the system to open, in order. */
	calls(): Promise<string[]>
}

/** Replaces `shell.openExternal` of the app under test, so that no browser or mail client starts. */
export async function stubOpenExternal(app: ElectronApplication): Promise<ExternalCalls> {
	await app.evaluate(({ shell }) => {
		const opened: string[] = []
		globalThis.__ttufxExternal = opened
		;(shell as unknown as Record<string, unknown>).openExternal = async (url: string) => {
			opened.push(url)
		}
	})
	return { calls: () => app.evaluate(() => globalThis.__ttufxExternal ?? []) }
}
