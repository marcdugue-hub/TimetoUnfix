import { type Browser, expect, type Locator, type Page, test } from '@playwright/test'
import { type Fake, type SignedInServer, startFake, startSignedIn } from './helpers/auth'
import { boardTitled, onDocuments, section } from './helpers/documents'
import type { TestOwner } from './helpers/owners'

/**
 * The documents page restyled on the tokens (change `themed-documents-page`, decision 0138): the
 * fake provider and a signed-in server of their own, whitelisted owners of their own (one per
 * test, so that each test sees only its own boards), a window of 1280 by 800 pixels. Colours are
 * read through `getComputedStyle` as `rgb()` strings, positions through `boundingBox()`.
 */
const OWNERS: readonly string[] = Array.from(
	{ length: 12 },
	(_, i) => `themed-doc-${i + 1}@example.test`,
)

/** The owner `i` of the whitelist, named `Owner <i>`. */
function owner(i: number): TestOwner {
	return { email: OWNERS[i] ?? '', name: `Owner ${i}` }
}

let fake: Fake
let server: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	server = await startSignedIn(fake, [...OWNERS])
})

test.afterAll(async () => {
	await server?.stop()
	await fake?.stop()
})

/** `who` on the documents page in a window of 1280 by 800, after `prepare` ran on it, reloaded. */
async function openPage(
	browser: Browser,
	who: TestOwner,
	prepare: (page: Page) => Promise<void> = async () => {},
): Promise<Page> {
	const page = await onDocuments(browser, server, who)
	await page.setViewportSize({ width: 1280, height: 800 })
	await prepare(page)
	await page.reload()
	await expect(page.getByTestId('documents-list')).toBeVisible()
	return page
}

/** The computed value of the CSS property `property` of `locator`. */
function computed(locator: Locator, property: string): Promise<string> {
	return locator.evaluate(
		(element, name) => getComputedStyle(element).getPropertyValue(name),
		property,
	)
}

/** The button named `name` (exact) inside `scope`. */
function button(scope: Page | Locator, name: string): Locator {
	return scope.getByRole('button', { name, exact: true })
}

/** The box of `locator`, which must be shown. */
async function box(locator: Locator) {
	const found = await locator.boundingBox()
	if (found === null) throw new Error('no box')
	return found
}

test.describe('The documents page sets its primary and destructive actions apart', () => {
	test('New board and Import a board lead the page', async ({ browser }) => {
		const page = await openPage(browser, owner(0), async (p) => {
			await boardTitled(p, 'Plan')
		})
		const create = button(page, 'New board')
		const importing = button(page, 'Import a board')
		expect(await computed(create, 'background-color')).toBe('rgb(11, 87, 208)')
		expect(await computed(create, 'color')).toBe('rgb(255, 255, 255)')
		expect(await computed(importing, 'background-color')).toBe('rgb(255, 255, 255)')
		expect(await computed(importing, 'border-top-width')).toBe('1px')
		expect(await computed(importing, 'border-top-style')).toBe('solid')
		expect(await computed(importing, 'border-top-color')).toBe('rgb(138, 138, 138)')
		expect(await computed(importing, 'color')).toBe('rgb(26, 26, 26)')
		const heading = section(page, 'My boards').getByRole('heading', { name: 'My boards' })
		const top = (await box(heading)).y
		expect((await box(create)).y).toBeLessThan(top)
		expect((await box(importing)).y).toBeLessThan(top)
		await page.context().close()
	})
})
