import { expect, type Page, test } from '@playwright/test'
import type { Document } from '../src/core-pkg/board'
import {
	armTool,
	click,
	frame,
	openEditor,
	openPanel,
	readShapes,
	relay,
	seed,
	sequenceNames,
	setCamera,
	slideButton,
	undo,
} from './helpers'

/**
 * Change `author-undo` (spec `undo-redo`): in a shared document, undo and redo touch only the
 * author's own steps, and an own step another participant changed since is skipped. Two pages of
 * the app on one board hand their patches to each other through the test hook, numbered in one
 * sequence as a server would relay them (`relay`): no server is needed.
 */

test.use({ locale: 'en-US' })

/** Guides off: a drag lands where the pointer says. */
const FREE: Document['settings'] = { nonOverlap: true, guides: false }

/**
 * The first page (author `ab`) and a second page of the same context (author `cd`), both on the
 * document `doc`, the camera at the origin.
 */
async function pair(page: Page, doc: Document) {
	const other = await page.context().newPage()
	for (const [p, author] of [
		[page, 'ab'],
		[other, 'cd'],
	] as const) {
		await openEditor(p, `&authorSeed=${author}`)
		await seed(p, doc)
		await setCamera(p, { x: 0, y: 0, zoom: 1 })
	}
	return { other, hand: relay(page, other) }
}

/** The names of the frames a page holds on its current page, sorted. */
async function frameNames(page: Page): Promise<string[]> {
	return (await readShapes(page))
		.filter((s) => s.kind === 'frame')
		.map((s) => s.name ?? '')
		.sort()
}

/** The frames "A" and "B" in a row, in that sequence. */
function twoFrames(): Document {
	return {
		nextId: 100,
		settings: FREE,
		shapes: [
			frame({ id: 'A', x: 100, y: 100, w: 320, h: 180, name: 'A' }),
			frame({ id: 'B', x: 600, y: 100, w: 320, h: 180, name: 'B' }),
		],
	}
}

const KEEPS = 'Undo keeps the order of the slides another participant changed'

test(`${KEEPS} › Undo after a remote reorder of the slides keeps the remote order`, async ({
	page,
}) => {
	const { other, hand } = await pair(page, twoFrames())
	await openPanel(other)
	await slideButton(other, 'B', 'up').click()
	await hand(other)
	expect(await sequenceNames(page)).toEqual(['B', 'A'])
	await armTool(page, 'frame')
	await click(page, { x: 300, y: 600 })
	await hand(page)
	expect(await sequenceNames(other)).toEqual(['B', 'A', 'Frame 1'])
	await undo(page)
	await hand(page)
	for (const p of [page, other]) {
		expect(await sequenceNames(p)).toEqual(['B', 'A'])
		expect(await frameNames(p)).toEqual(['A', 'B'])
	}
})
