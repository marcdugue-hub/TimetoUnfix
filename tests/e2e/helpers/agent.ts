import type { Page } from '@playwright/test'
import type { CommandOutcome, Description } from '../../../apps/editor/src/core-pkg/board'

/**
 * Applies a command of the command language through the test hook, as an agent channel does
 * (change `agent-commands`, design D14): the real gateway records it and the board draws it.
 */
export async function command(page: Page, json: string | object): Promise<CommandOutcome> {
	return page.evaluate((c) => {
		const hook = window.__e2e
		if (!hook) throw new Error('hook not ready')
		return hook.command(c)
	}, json)
}

/** The document as `describe` gives it. */
export async function describeDocument(page: Page): Promise<Description> {
	return page.evaluate(() => {
		const hook = window.__e2e
		if (!hook) throw new Error('hook not ready')
		return hook.describe()
	})
}
