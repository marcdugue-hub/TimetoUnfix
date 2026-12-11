import type { Page } from '@playwright/test'

/** A look of a screen: the default one, or the example theme of `deploy/theme/`. */
export type Look = 'default' | 'themed'

/** Writes the picture of `page` as `<TTUFX_SCREENS_DIR>/<name>[--themed].png`. */
export async function capture(_page: Page, _name: string, _look: Look): Promise<void> {
	throw new Error('not implemented')
}
