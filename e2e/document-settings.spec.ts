import { expect, type Page, test } from '@playwright/test'
import { footprintsOverlap } from '../src/spike/geometry'
import {
	CREW,
	dragShapeBy,
	footprintsOnPage,
	openEditor,
	readShape,
	seedBase,
	seedShape,
	selectedIds,
	undo,
} from './helpers'

const A = 'shape:baseA'
const B = 'shape:baseB'

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

async function openMenu(page: Page) {
	await page.getByTestId('settings-button').click()
	await expect(page.getByTestId('settings-menu')).toBeVisible()
}

const option = (page: Page) => page.getByTestId('setting-base-non-overlap')

async function setOption(page: Page, enabled: boolean) {
	if ((await option(page).getAttribute('aria-checked')) !== String(enabled))
		await option(page).click()
	await expect(option(page)).toHaveAttribute('aria-checked', String(enabled))
}

/** Upper-left diagonal of a Base outline: away from handles and members. */
async function grabOf(page: Page, id: string) {
	const s = await readShape(page, id)
	return {
		x: s.bounds.x + s.bounds.w / 2 - (s.bounds.w / 2) * Math.SQRT1_2,
		y: s.bounds.y + s.bounds.h / 2 - (s.bounds.h / 2) * Math.SQRT1_2,
	}
}

async function moveBase(page: Page, id: string, delta: { x: number; y: number }) {
	await page.keyboard.press('Escape')
	await dragShapeBy(page, id, delta, await grabOf(page, id))
}

async function overlapping(page: Page): Promise<boolean> {
	const fps = await footprintsOnPage(page)
	return footprintsOverlap(fps.get(A) ?? [], fps.get(B) ?? [])
}

/** Resolves when the document record held by the local persistence matches. */
async function waitForPersisted(page: Page, nonOverlap: boolean | undefined) {
	await expect
		.poll(
			async () =>
				page.evaluate(async () => {
					const names = (await indexedDB.databases()).map((d) => d.name ?? '')
					const name = names.find((n) => n.startsWith('TLDRAW_DOCUMENT'))
					if (!name) return 'no-db'
					const db = await new Promise<IDBDatabase>((resolve, reject) => {
						const req = indexedDB.open(name)
						req.onsuccess = () => resolve(req.result)
						req.onerror = () => reject(req.error)
					})
					const stores = [...db.objectStoreNames]
					const store = stores.find((n) => n === 'records') ?? stores[0]
					if (!store) return 'no-store'
					const all = await new Promise<unknown[]>((resolve, reject) => {
						const req = db.transaction(store).objectStore(store).getAll()
						req.onsuccess = () => resolve(req.result as unknown[])
						req.onerror = () => reject(req.error)
					})
					db.close()
					const doc = all.find((r) => (r as { typeName?: string }).typeName === 'document') as
						| { meta?: Record<string, unknown> }
						| undefined
					return String(doc?.meta?.baseNonOverlap)
				}),
			{ timeout: 10_000 },
		)
		.toBe(String(nonOverlap))
}

test.describe('Document settings menu', () => {
	test('Open the settings menu', async ({ page }) => {
		await openMenu(page)
		await expect(option(page)).toBeVisible()
	})
})

test.describe('Base non-overlap switch', () => {
	test('Enabled by default', async ({ page }) => {
		await openMenu(page)
		await expect(option(page)).toHaveAttribute('aria-checked', 'true')
	})

	test('Disabled allows overlap', async ({ page }) => {
		await seedBase(page, A, { x: 100, y: 140 })
		await seedBase(page, B, { x: 620, y: 140 })
		await openMenu(page)
		await setOption(page, false)
		const before = await readShape(page, A)

		await moveBase(page, A, { x: 400, y: 0 })

		const after = await readShape(page, A)
		expect(after.bounds.x).toBeCloseTo(before.bounds.x + 400, 0)
		expect(await overlapping(page)).toBe(true)
	})

	test('Re-enabling moves nothing', async ({ page }) => {
		await seedBase(page, A, { x: 100, y: 140 })
		await seedBase(page, B, { x: 620, y: 140 })
		await openMenu(page)
		await setOption(page, false)
		await moveBase(page, A, { x: 400, y: 0 })
		expect(await overlapping(page)).toBe(true)
		const a = await readShape(page, A)
		const b = await readShape(page, B)

		await setOption(page, true)

		expect(await readShape(page, A)).toEqual(a)
		expect(await readShape(page, B)).toEqual(b)
	})

	test('Re-enabled rule applies to later gestures', async ({ page }) => {
		await seedBase(page, A, { x: 100, y: 140 })
		await seedBase(page, B, { x: 620, y: 140 })
		await openMenu(page)
		await setOption(page, false)
		await setOption(page, true)

		await moveBase(page, A, { x: 600, y: 0 })

		expect(await overlapping(page)).toBe(false)
		const a = await readShape(page, A)
		expect(a.bounds.x).toBeGreaterThan(100 + 100)
		expect(620 - (a.bounds.x + a.bounds.w)).toBeLessThan(2)
	})

	test('Setting is kept when the document is reopened', async ({ page }) => {
		await openMenu(page)
		await setOption(page, false)
		await waitForPersisted(page, false)

		await page.reload()
		await page.waitForFunction(() => window.__e2e?.ready === true)

		await openMenu(page)
		await expect(option(page)).toHaveAttribute('aria-checked', 'false')
	})
})

test.describe('Setting changes are not undoable', () => {
	test('Undo does not revert the setting', async ({ page }) => {
		await seedShape(page, CREW, 'shape:crew', { x: 400, y: 300 }, { w: 120, h: 30 })
		const start = await readShape(page, 'shape:crew')
		await dragShapeBy(page, 'shape:crew', { x: 100, y: 60 })
		expect(await selectedIds(page)).toEqual(['shape:crew'])
		await openMenu(page)
		await setOption(page, false)
		await undo(page)

		const after = await readShape(page, 'shape:crew')
		expect(after.bounds.x).toBeCloseTo(start.bounds.x, 0)
		expect(after.bounds.y).toBeCloseTo(start.bounds.y, 0)
		await expect(option(page)).toHaveAttribute('aria-checked', 'false')
	})
})
