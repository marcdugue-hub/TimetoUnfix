import { expect, type Locator, type Page } from '@playwright/test'

/**
 * The settings button of the Display group folds the seven document switches in a panel (change
 * `top-bar-tidy`, spec `icon-toolbar`, design D10). A test that presses a switch unfolds the panel
 * first, through these helpers. Keyboard focus opens the panel, not the hover: it does not depend on
 * where the pointer is.
 *
 * While the page still has no `behavior-button`, they do nothing, so that the specs that use them
 * pass on the old bar as well.
 */
export async function openBehaviorPanel(page: Page): Promise<void> {
	const button = page.getByTestId('behavior-button')
	if ((await button.count()) === 0) return
	if ((await button.getAttribute('aria-expanded')) === 'true') return
	// A button that already has the focus (after Escape) takes no focus event: blur it first.
	await button.blur()
	await button.focus()
	await expect(button).toHaveAttribute('aria-expanded', 'true')
}

/** Unfolds the panel, then returns the locator of the switch with this test id. */
export async function behaviorSwitch(page: Page, testId: string): Promise<Locator> {
	await openBehaviorPanel(page)
	return page.getByTestId(testId)
}

/** Unfolds the panel, then presses the switch with this test id. */
export async function pressBehaviorSwitch(page: Page, testId: string): Promise<void> {
	await (await behaviorSwitch(page, testId)).click()
}
