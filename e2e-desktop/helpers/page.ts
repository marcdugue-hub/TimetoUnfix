import type { Page } from '@playwright/test'

declare global {
	interface Window {
		__dialogs?: { save: number; open: number }
	}
}

/**
 * Replaces the two page calls that would show a native dialog (the download click of Save and the
 * chooser click of Open) by counters, so that a shortcut can be tested without any system dialog.
 */
export async function spyDialogs(page: Page): Promise<void> {
	await page.evaluate(() => {
		const dialogs = { save: 0, open: 0 }
		window.__dialogs = dialogs
		HTMLAnchorElement.prototype.click = function () {
			if (this.hasAttribute('download')) dialogs.save++
		}
		HTMLInputElement.prototype.click = function () {
			if (this.type === 'file') dialogs.open++
		}
	})
}

export async function dialogCalls(page: Page): Promise<{ save: number; open: number }> {
	return page.evaluate(() => window.__dialogs ?? { save: 0, open: 0 })
}
