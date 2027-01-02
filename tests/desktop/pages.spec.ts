import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
	bar,
	base,
	buildTtufxV2,
	createPage,
	currentPage,
	editingId,
	manifestOf,
	pageControl,
	pageList,
	pageShapes,
	pagesNamed,
	postIt,
	readHistory,
	readShapes,
	renamePage,
	reorderPage,
	seed,
	switchPage,
	type TtufxPage,
	toScreen,
} from '../e2e/helpers'
import { chooseMenuItem, menuItems } from './helpers/menu'
import {
	closeWindow,
	expect,
	openThrough,
	press,
	readDoc,
	type Session,
	settle,
	test,
	titleOf,
	writeDoc,
} from './helpers/session'

/**
 * The pages in the real shell (change `pages-model`, design D11): a file of two pages opens on its
 * first page and saves its pages with Save As; a version 1 file is saved in version 2. Nothing new
 * goes through the HostAdapter: Open and Save still move bytes.
 */
test.describe('The pages of the document travel in the file', () => {
	test('Desktop: a file of two pages opens on its first page and Save As writes both', async ({
		start,
	}) => {
		const s = await start()
		const path = join(s.dialogs.dir, 'two-pages.ttufx')
		await writeFile(
			path,
			buildTtufxV2([
				{ id: 'p1', name: 'Today', shapes: [base('A', 100, 100)] },
				{ id: 'p2', name: 'Target', shapes: [bar('C', undefined, 400, 300, 300, 44)] },
			]),
		)
		const opened = await openThrough(s, s.page, path)
		expect(await currentPage(opened)).toBe('p1')
		expect((await readShapes(opened)).map((x) => x.id)).toEqual(['A'])
		await switchPage(opened, 'p2')
		expect((await readShapes(opened)).map((x) => x.id)).toEqual(['C'])
		const copy = join(s.dialogs.dir, 'copy.ttufx')
		await s.dialogs.answerSave(copy)
		await press(opened, 'saveAs')
		await expect
			.poll(async () => {
				try {
					return (await readDoc(copy)).document.pages?.map((p) => p.name)
				} catch {
					return null
				}
			})
			.toEqual(['Today', 'Target'])
		const read = await readDoc(copy)
		expect(read.manifest.formatVersion).toBe(2)
		expect(read.document.pages?.[1]?.shapes?.map((x) => x.id)).toEqual(['C'])
		expect((await pageList(opened)).current).toBe('p2')
		expect((await pageShapes(opened, 'p1')).map((x) => x.id)).toEqual(['A'])
	})

	test('Desktop: a version 1 file is saved in version 2', async ({ start }) => {
		const s = await start()
		const path = await writeDoc(s.dialogs.dir, 'old.ttufx', {
			document: { shapes: [base('A', 100, 100)], nextId: 1 },
		})
		const opened = await openThrough(s, s.page, path)
		expect((await pageList(opened)).pages.map((p) => p.name)).toEqual(['Page 1'])
		await press(opened, 'save')
		await expect.poll(async () => (await readDoc(path)).manifest.formatVersion).toBe(2)
		const read = await readDoc(path)
		expect(read.document.pages?.map((p) => p.name)).toEqual(['Page 1'])
		expect(read.document.pages?.[0]?.shapes?.map((x) => x.id)).toEqual(['A'])
	})
})

/**
 * The View menu changes the page (change `pages-ui`, design D7): the two entries reach the page
 * through the typed command channel, so that they act with a text open too.
 */
test.describe('The View menu changes the page', () => {
	test('Desktop: Next page and Previous page from the View menu', async ({ start }) => {
		const s = await start({ lang: 'en' })
		await seed(s.page, pagesNamed(['Today', 'Target']))
		const history = await readHistory(s.page)
		await chooseMenuItem(s.app, 'nextPage')
		await expect.poll(() => currentPage(s.page)).toBe('p2')
		await expect(pageControl(s.page)).toHaveText('Target')
		await chooseMenuItem(s.app, 'previousPage')
		await expect.poll(() => currentPage(s.page)).toBe('p1')
		await expect(pageControl(s.page)).toHaveText('Today')
		expect(await readHistory(s.page)).toEqual(history)
		expect(s.app.windows()).toHaveLength(1)
	})

	test('Desktop: a page entry ends an open text', async ({ start }) => {
		const s = await start({ lang: 'en' })
		await seed(s.page, {
			...pagesNamed(['Page 1', 'Page 2']),
			shapes: [postIt('P', 300, 300)],
		})
		const at = await toScreen(s.page, { x: 400, y: 400 })
		await s.page.mouse.dblclick(at.x, at.y)
		await expect.poll(() => editingId(s.page)).toBe('P')
		await s.page.keyboard.type('Plan')
		await chooseMenuItem(s.app, 'nextPage')
		await expect.poll(() => currentPage(s.page)).toBe('p2')
		expect(await editingId(s.page)).toBeNull()
		expect((await pageShapes(s.page, 'p1'))[0]?.text).toContain('Plan')
	})

	test('Desktop: a page entry under a modal dialog changes nothing', async ({ start }) => {
		const s = await start({ lang: 'en' })
		await seed(s.page, pagesNamed(['Page 1', 'Page 2']))
		await s.page.getByTestId('help-button').click()
		await expect(s.page.getByTestId('help-dialog')).toBeVisible()
		await chooseMenuItem(s.app, 'nextPage')
		await settle(s.page)
		expect(await currentPage(s.page)).toBe('p1')
		await expect(s.page.getByTestId('help-dialog')).toBeVisible()
	})

	test('Desktop: Previous page on the first page does nothing', async ({ start }) => {
		const s = await start({ lang: 'en' })
		await seed(s.page, pagesNamed(['Page 1', 'Page 2']))
		const history = await readHistory(s.page)
		await chooseMenuItem(s.app, 'previousPage')
		await settle(s.page)
		expect(await currentPage(s.page)).toBe('p1')
		expect(await readHistory(s.page)).toEqual(history)
	})

	test('macOS: the page entries are disabled with no window', async ({ start }) => {
		test.skip(process.platform !== 'darwin', 'the application outlives its windows on macOS only')
		const s = await start()
		await closeWindow(s.app, s.page)
		await expect.poll(() => s.app.windows()).toHaveLength(0)
		await expect
			.poll(async () =>
				(await menuItems(s.app))
					.filter((i) => i.id === 'previousPage' || i.id === 'nextPage')
					.map((i) => i.enabled),
			)
			.toEqual([false, false])
	})
})

test.describe('Pages leave the window title and the close question as they are', () => {
	/** Writes `plan.ttufx` with these pages (and a title when given) and opens it in a new window. */
	async function openPlan(s: Session, pages: TtufxPage[], title?: string) {
		const path = join(s.dialogs.dir, 'plan.ttufx')
		const manifest = manifestOf(
			title === undefined ? { formatVersion: 2 } : { formatVersion: 2, title },
		)
		await writeFile(path, buildTtufxV2(pages, {}, { manifest }))
		return { path, opened: await openThrough(s, s.page, path) }
	}
	const TWO = [
		{ id: 'p1', name: 'Today', shapes: [base('A', 100, 100)] },
		{ id: 'p2', name: 'Target', shapes: [bar('C', undefined, 400, 300, 300, 44)] },
	]
	const ONE = [{ id: 'p1', name: 'Page 1', shapes: [base('A', 100, 100)] }]

	test('Desktop: switching the page leaves the window title', async ({ start }) => {
		const s = await start()
		const { opened } = await openPlan(s, TWO, 'Plan 2027')
		await expect.poll(() => titleOf(s.app, opened)).toBe('Plan 2027 - TimeToUnfix')
		await switchPage(opened, 'p2')
		expect(await currentPage(opened)).toBe('p2')
		await settle(opened)
		expect(await titleOf(s.app, opened)).toBe('Plan 2027 - TimeToUnfix')
	})

	test('Desktop: a renamed page does not reach the window title', async ({ start }) => {
		const s = await start()
		const { opened } = await openPlan(s, ONE, 'Plan 2027')
		await createPage(opened)
		await renamePage(opened, await currentPage(opened), 'Target')
		await expect.poll(() => titleOf(s.app, opened)).toBe('• Plan 2027 - TimeToUnfix')
		const title = await titleOf(s.app, opened)
		expect(title).not.toContain('Target')
		expect(title).not.toContain('Page 2')
	})

	test('Desktop: closing a window after a page operation asks', async ({ start }) => {
		const s = await start()
		const { path, opened } = await openPlan(s, ONE)
		await createPage(opened)
		await expect.poll(() => titleOf(s.app, opened)).toContain('•')
		await s.dialogs.answerMessageBox(1)
		await closeWindow(s.app, opened)
		await expect.poll(() => s.app.windows()).toHaveLength(1)
		const calls = await s.dialogs.messageCalls()
		expect(calls).toHaveLength(1)
		expect(calls[0]).toMatchObject({ attached: true, buttons: ['Save', "Don't Save", 'Cancel'] })
		expect((await readDoc(path)).document.pages ?? [{}]).toHaveLength(1)
	})

	test('Desktop: a page switch alone closes without asking', async ({ start }) => {
		const s = await start()
		const { opened } = await openPlan(s, TWO)
		await switchPage(opened, 'p2')
		expect(await currentPage(opened)).toBe('p2')
		await settle(opened)
		await closeWindow(s.app, opened)
		await expect.poll(() => s.app.windows()).toHaveLength(1)
		expect(await s.dialogs.messageCalls()).toEqual([])
	})

	test('Desktop: Save in the question keeps the pages', async ({ start }) => {
		const s = await start()
		const { path, opened } = await openPlan(s, ONE)
		await createPage(opened)
		const created = await currentPage(opened)
		await renamePage(opened, created, 'Target')
		await reorderPage(opened, created, 0)
		expect((await pageList(opened)).pages.map((p) => p.name)).toEqual(['Target', 'Page 1'])
		await s.dialogs.answerMessageBox(0)
		await closeWindow(s.app, opened)
		await expect.poll(() => s.app.windows()).toHaveLength(1)
		await expect
			.poll(async () => ((await readDoc(path)).document.pages ?? []).map((p) => p.name))
			.toEqual(['Target', 'Page 1'])
	})
})
