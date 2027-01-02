import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Camera, Document, Input, Shape } from '../../apps/editor/src/core-pkg/board'
import {
	applyPatch,
	armTool,
	BASES_ONLY,
	bar,
	base,
	chooseFrameRatio,
	click,
	connector,
	content,
	copyShortcut,
	createPage,
	createShape,
	currentPage,
	cutShortcut,
	deletePage,
	drag,
	dragRect,
	dragShapeBy,
	drawLasso,
	duplicatePage,
	duplicateShortcut,
	editingId,
	eventLog,
	frameNameCenter,
	leftOf,
	letterBox,
	moveTo,
	openEditor,
	openPanel,
	pageAction,
	pageList,
	pasteShortcut,
	patches,
	postIt,
	press,
	pressBehaviorSwitch,
	pressEscape,
	readCamera,
	readDocument,
	readHistory,
	readShape,
	rect,
	redo,
	release,
	renamePage,
	reorderPage,
	rotateTo,
	seed,
	selectedIds,
	setCamera,
	slideButton,
	slideRow,
	switchPage,
	toScreen,
	undo,
	WORLD,
	wheel,
} from './helpers'
import { command } from './helpers/agent'

/**
 * Parity fixtures shared with `crates/board-core/tests/replay.rs`. A fixture is a real session
 * recorded in the browser: starting document, raw input events, and the end state. Regenerate
 * with `UPDATE_FIXTURES=1 npx playwright test tests/e2e/replay-fixtures.spec.ts --project=chromium`.
 */
const DIR = fileURLToPath(new URL('../../crates/board-core/tests/fixtures/', import.meta.url))
const UPDATE = process.env.UPDATE_FIXTURES === '1'

const A_OUTLINE = { x: 100, y: 200 }
const B_OUTLINE = { x: 500, y: 200 }
const C_OUTLINE = { x: 100, y: 500 }

interface Session {
	name: string
	document: Document
	play(page: Page): Promise<void>
}

const SESSIONS: Session[] = [
	{
		name: 'stopped-drag',
		document: BASES_ONLY,
		play: (page) => drag(page, A_OUTLINE, B_OUTLINE),
	},
	{
		name: 'full-session',
		document: WORLD,
		async play(page) {
			await drag(page, A_OUTLINE, B_OUTLINE)
			await press(page, B_OUTLINE)
			await moveTo(page, { x: 560, y: 240 })
			await pressEscape(page)
			await release(page)
			await wheel(page, { x: 400, y: 300 }, { y: 80 })
			await wheel(page, { x: 200, y: 200 }, { y: -100 }, { ctrl: true })
			await click(page, C_OUTLINE)
			await click(page, B_OUTLINE, { shift: true })
			await dragShapeBy(page, 'C', { x: 20, y: 10 }, C_OUTLINE)
			await pressBehaviorSwitch(page, 'non-overlap-switch')
			await drag(page, leftOf(await readShape(page, 'A')), {
				x: leftOf(await readShape(page, 'A')).x + 150,
				y: 200,
			})
			await undo(page)
			await undo(page)
			await redo(page)
		},
	},
]

/** Creation, placement, deletion, undo and redo, with the palette and the keyboard. */
const CREATION: Session = {
	name: 'creation-and-deletion',
	document: { shapes: [base('A', 100, 100, 416, 400)], settings: { nonOverlap: true } },
	async play(page) {
		// A Base over the first one: placed beside it. A Base in free space.
		await createShape(page, 'baseStronglyAligned', { x: 400, y: 300 })
		await createShape(page, 'baseStronglyAligned', { x: 1100, y: 650 })
		// A Crew bar inside the first Base becomes its member; a Turf is free.
		await createShape(page, 'crewBar', { x: 308, y: 300 })
		await createShape(page, 'turfTeamOfTeams', { x: 700, y: 700 })
		// Delete the first Base with its member, then undo and redo it.
		await click(page, { x: 308, y: 100 })
		await page.keyboard.press('Delete')
		await undo(page)
		await redo(page)
	},
}

/**
 * One shape of each family is created, a Crew gets a label and is resized, then resized again
 * toward a second Base (the member stops at contact), the member resize switch is turned off and
 * on, and the steps are undone and redone.
 */
const UNFIX_SHAPES: Session = {
	name: 'unfix-shapes',
	document: {
		shapes: [base('A', 100, 100, 416, 400), base('B', 700, 100, 416, 400)],
		settings: { nonOverlap: true },
	},
	async play(page) {
		await createShape(page, 'forumRegional', { x: 250, y: 260 })
		await createShape(page, 'crewPlatform', { x: 308, y: 430 })
		await createShape(page, 'turfTeamOfTeams', { x: 900, y: 620 })
		await createShape(page, 'baseStronglyAligned', { x: 300, y: 620 })
		// A label on the Crew, then a free resize and a resize that stops at contact with Base B.
		await click(page, { x: 308, y: 430 })
		await page.keyboard.press('Enter')
		await page.keyboard.type('Ops')
		await pressEscape(page)
		await drag(page, { x: 534, y: 430 }, { x: 560, y: 430 })
		await drag(page, { x: 560, y: 430 }, { x: 900, y: 430 })
		// With the member rule off the same resize overlaps the Base; then it is on again.
		await pressBehaviorSwitch(page, 'member-resize-switch')
		await drag(page, { x: 733, y: 430 }, { x: 790, y: 430 })
		await pressBehaviorSwitch(page, 'member-resize-switch')
		await undo(page)
		await undo(page)
		await redo(page)
	},
}

/**
 * A post-it is created, gets a text, is resized by a handle (the page hands the core the text
 * measure as data), then the steps are undone and redone.
 */
const POST_IT_TEXT: Session = {
	name: 'post-it-text',
	document: { shapes: [], settings: { nonOverlap: true } },
	async play(page) {
		await createShape(page, 'postIt', { x: 400, y: 300 })
		expect(await editingId(page)).not.toBeNull()
		await page.keyboard.type('Plan')
		await pressEscape(page)
		await drag(page, { x: 500, y: 400 }, { x: 577, y: 451 })
		await undo(page)
		await undo(page)
		await redo(page)
	},
}

/**
 * An avatar is created, gets another face, becomes a Lead and a name (the page hands the core the
 * drawn size of the name as data), is moved, is clicked on its name, has its name edited, is
 * deleted by its toolbar, and the steps are undone and redone.
 */
const AVATARS: Session = {
	name: 'avatars',
	document: { shapes: [base('A', 100, 100, 416, 400)], settings: { nonOverlap: true } },
	async play(page) {
		await createShape(page, 'avatar', { x: 250, y: 250 })
		const [id] = await selectedIds(page)
		if (!id) throw new Error('no avatar was created')
		await page.getByTestId('avatar-face').click()
		await page.getByTestId('avatar-face-alien').click()
		await page.getByTestId('avatar-role').click()
		await page.getByTestId('avatar-name').click()
		await page.keyboard.type('Alice')
		await page.keyboard.press('Enter')
		await dragShapeBy(page, id, { x: 60, y: 30 })
		// Leave the selection, then select the avatar again by a click on its name.
		await click(page, { x: 800, y: 650 })
		const name = await letterBox(page, id)
		if (!name) throw new Error('the name is not drawn')
		await page.mouse.click(name.x + name.w / 2, name.y + name.h / 2)
		await page.keyboard.press('Enter')
		await page.keyboard.press('ControlOrMeta+a')
		await page.keyboard.type('Bob')
		await pressEscape(page)
		await page.getByTestId('avatar-delete').click()
		await undo(page)
		await undo(page)
		await redo(page)
	},
}

/**
 * A rectangle, a Shift rectangle, a lasso, a rectangle canceled by Escape, a duplicate of a Base
 * with its members beside another Base, a copy and a paste (the fragment travels in the log as
 * data), a cut, and the steps undone and redone.
 */
const SELECTION_CLIPBOARD: Session = {
	name: 'selection-clipboard',
	document: {
		shapes: [
			base('A', 100, 100),
			base('B', 500, 100),
			bar('m1', 'A', 150, 180, 100, 40),
			bar('o1', 'A', 60, 230, 280, 30),
			bar('f1', undefined, 700, 500, 100, 40),
			bar('f2', undefined, 900, 500, 100, 40),
		],
		settings: { nonOverlap: true },
	},
	async play(page) {
		await dragRect(page, { x: 680, y: 480 }, { x: 820, y: 560 })
		await dragRect(page, { x: 880, y: 480 }, { x: 1020, y: 560 }, { hold: ['Shift'] })
		await drawLasso(page, [
			{ x: 680, y: 480 },
			{ x: 680, y: 560 },
			{ x: 820, y: 560 },
			{ x: 820, y: 480 },
		])
		// A rectangle canceled by Escape gives the selection of before it back.
		await press(page, { x: 880, y: 480 })
		await moveTo(page, { x: 1020, y: 560 })
		await pressEscape(page)
		await release(page)
		// A Base with its members is duplicated beside the Base it would overlap.
		await click(page, A_OUTLINE)
		await duplicateShortcut(page)
		// Copy a Base, paste it where the pointer is, cut a Crew bar.
		await click(page, B_OUTLINE)
		await copyShortcut(page)
		const at = await toScreen(page, { x: 800, y: 380 })
		await page.mouse.move(at.x, at.y)
		await pasteShortcut(page)
		await click(page, { x: 750, y: 520 })
		await cutShortcut(page)
		await undo(page)
		await undo(page)
		await redo(page)
	},
}

/**
 * The zoom controls: a ten-point step up, a ten-point step down and a menu level, each about the
 * centre of the visible board area. The camera inputs travel in the log, so a replay reproduces
 * the camera as well as the document (change `zoom-controls`, design D8).
 */
const ZOOM_CONTROLS: Session = {
	name: 'zoom-controls',
	document: {
		shapes: [base('A', 100, 100, 200, 200)],
		settings: { nonOverlap: true },
	},
	async play(page) {
		await page.getByTestId('zoom-in').click()
		await expect(page.getByTestId('zoom-level')).toHaveText('110 %')
		await page.getByTestId('zoom-out').click()
		await expect(page.getByTestId('zoom-level')).toHaveText('100 %')
		await page.getByTestId('zoom-level').click()
		await page.getByTestId('zoom-option-150').click()
		await expect(page.getByTestId('zoom-level')).toHaveText('150 %')
	},
}

/**
 * Same structure and same non-numeric values, numbers within `tolerance`. Two real sessions never
 * end on the same bits: Chromium hands the page pointer coordinates that differ from the recorded
 * ones in the last digits (measured: a few 1e-6 of a document unit between a live session and the
 * committed fixture). Only a replay of the same events must.
 */
/**
 * A session with pages (change `pages-model`): a page is created, renamed and gets a Base, the
 * first page is shown again and a Base moved, two undos (the second makes the other page
 * current), a redo, a duplicate, a reorder and a deletion. The starting document is a version 1
 * document, with no page list. The page operations go through the test hook (their controls
 * belong to `pages-ui`); the gestures are real.
 */
const PAGES: Session = {
	name: 'pages',
	document: {
		shapes: [base('A', 100, 100, 416, 400), base('B', 700, 100, 416, 400)],
		settings: { nonOverlap: true },
	},
	async play(page) {
		await createPage(page)
		const created = await currentPage(page)
		await renamePage(page, created, 'Target')
		await createShape(page, 'baseStronglyAligned', { x: 400, y: 300 })
		await switchPage(page, 'page-0')
		await drag(page, { x: 100, y: 300 }, { x: 140, y: 300 })
		await undo(page)
		await undo(page)
		// The second undo takes the Base of the other page back, which makes that page current.
		expect(await currentPage(page)).toBe(created)
		await redo(page)
		await duplicatePage(page, created)
		const copy = await currentPage(page)
		await reorderPage(page, copy, 0)
		await deletePage(page, created)
	},
}

/**
 * The free stack (change `stacking-order`): two Post-its and a free text that overlap, a right
 * click on the first Post-it and Bring to front from the context menu, then `[`, Alt+] and Alt+[ on
 * a selection of the two Post-its, and one undo and one redo.
 */
const STACKING: Session = {
	name: 'stacking',
	document: { shapes: [] },
	async play(page) {
		await createShape(page, 'postIt', { x: 300, y: 300 })
		await pressEscape(page)
		await createShape(page, 'postIt', { x: 380, y: 340 })
		await pressEscape(page)
		await createShape(page, 'text', { x: 340, y: 320 })
		await pressEscape(page)
		const at = await toScreen(page, { x: 210, y: 210 })
		await page.mouse.click(at.x, at.y, { button: 'right' })
		await page.getByTestId('context-menu-bringToFront').click()
		await click(page, { x: 470, y: 430 }, { shift: true })
		await page.keyboard.press('[')
		await page.keyboard.press('Alt+BracketRight')
		await page.keyboard.press('Alt+BracketLeft')
		await undo(page)
		await redo(page)
	},
}

/**
 * A session with connectors (change `connectors-model`, design D17): two rectangles, a Crew bar and
 * three connectors (elbow attached at both ends, straight, two free ends); a rectangle dragged,
 * the other resized, the first turned, the free connector dragged, the Crew bar deleted, undo and
 * redo.
 */
const CONNECTORS: Session = {
	name: 'connectors',
	document: {
		shapes: [
			rect('A', 100, 100),
			rect('B', 400, 300),
			bar('C', undefined, 100, 500, 200, 44),
			connector('k1', { shape: 'A', anchor: 'right' }, { shape: 'B', anchor: 'left' }),
			connector('k2', { shape: 'A', anchor: 'bottom' }, { shape: 'C', anchor: 'top' }, 'straight'),
			connector('k3', { x: 700, y: 100 }, { x: 900, y: 200 }),
		],
		settings: { nonOverlap: false, guides: false },
	} as Document,
	async play(page) {
		await drag(page, { x: 180, y: 150 }, { x: 230, y: 150 })
		await click(page, { x: 480, y: 350 })
		await drag(page, { x: 560, y: 350 }, { x: 600, y: 350 })
		await click(page, { x: 230, y: 150 })
		await rotateTo(page, 'A', 30)
		await drag(page, { x: 800, y: 100 }, { x: 800, y: 150 })
		await click(page, { x: 200, y: 522 })
		await page.keyboard.press('Delete')
		await undo(page)
		await redo(page)
	},
}

/**
 * A session that draws connectors (change `connectors-draw`, spec `connectors`, "A session that
 * draws connectors replays without a browser"): rectangles A, B and C; a connector drawn from the
 * right handle of A to the left handle of B, one from the bottom handle of A to an empty point, a
 * drawing canceled with Escape, the end of the first connector dragged onto the right handle of C,
 * undo and redo.
 */
const CONNECTORS_DRAW: Session = {
	name: 'connectors-draw',
	document: {
		shapes: [rect('A', 100, 100), rect('B', 400, 100), rect('C', 100, 300)],
		settings: { nonOverlap: false, guides: false },
	} as Document,
	async play(page) {
		const selectA = async () => {
			await page.waitForTimeout(600)
			await click(page, { x: 180, y: 150 })
		}
		await selectA()
		await drag(page, { x: 274, y: 150 }, { x: 386, y: 150 })
		await selectA()
		await drag(page, { x: 180, y: 214 }, { x: 700, y: 500 })
		await selectA()
		await press(page, { x: 274, y: 150 })
		await moveTo(page, { x: 350, y: 260 })
		await pressEscape(page)
		await release(page)
		await page.waitForTimeout(600)
		await click(page, { x: 330, y: 150 })
		await drag(page, { x: 400, y: 150 }, { x: 274, y: 350 })
		await undo(page)
		await redo(page)
	},
}

/**
 * A session with frames (spec `frames`, "A session with frames replays without a browser"): two
 * frames drawn by a drag, one selected by its line and moved, one selected by its name, resized
 * and renamed, the ratio 4:3 applied, a duplicate made and deleted, undo and redo. The measured
 * size of a name is data of the log.
 */
const FRAMES: Session = {
	name: 'frames',
	document: {
		shapes: [postIt('P', 650, 380, 100, 100)],
		settings: { nonOverlap: false, guides: false },
		language: 'en',
	} as Document,
	async play(page) {
		const pause = () => page.waitForTimeout(600)
		await armTool(page, 'frame')
		await drag(page, { x: 100, y: 100 }, { x: 420, y: 280 })
		await armTool(page, 'frame')
		await drag(page, { x: 500, y: 100 }, { x: 820, y: 280 })
		await pause()
		// The first frame, by its line, moved.
		await click(page, { x: 101, y: 190 })
		await drag(page, { x: 101, y: 190 }, { x: 121, y: 210 })
		await pause()
		// The second frame, by its name, resized by its bottom right corner.
		const name = await frameNameCenter(page, 'frame-1')
		await page.mouse.click(name.x, name.y)
		await drag(page, { x: 820, y: 280 }, { x: 900, y: 325 })
		await pause()
		// Renamed from its field.
		const renamed = await frameNameCenter(page, 'frame-1')
		await page.mouse.dblclick(renamed.x, renamed.y)
		await page.keyboard.type('Intro')
		await page.keyboard.press('Enter')
		await chooseFrameRatio(page, '4:3')
		await pause()
		await click(page, { x: 121, y: 250 })
		await duplicateShortcut(page)
		await page.keyboard.press('Delete')
		await undo(page)
		await redo(page)
	},
}

/** A frame of 320 by 180 at (x, y), named after its id. */
const slideFrame = (id: string, x: number, y: number): Shape =>
	({ id, kind: 'frame', x, y, w: 320, h: 180, name: id }) as Shape

/** Drags the row of a slide in the panel to the client height `toY`, in steps. */
async function dragSlideRow(page: Page, name: string, toY: number): Promise<void> {
	const box = await slideRow(page, name).boundingBox()
	if (!box) throw new Error(`no row ${name}`)
	const x = box.x + 16
	const y = box.y + box.height / 2
	await page.mouse.move(x, y)
	await page.mouse.down()
	for (let i = 1; i <= 8; i++) await page.mouse.move(x, y + ((toY - y) * i) / 8)
	await page.mouse.up()
}

/**
 * A session with slides (spec `presentation`, "A session with slides replays without a browser"):
 * frames on two pages, a reorder by a drag and by Move up, a rename from the panel, the transition
 * set to cut, a frame deleted, a page duplicated and deleted, undo and redo. Going to a slide sends
 * a page switch and a camera, data of the log like every input.
 */
const PRESENTATION: Session = {
	name: 'presentation',
	document: {
		nextId: 100,
		shapes: [slideFrame('A', 100, 100), slideFrame('B', 500, 100)],
		pages: [
			{ id: 'page-0', name: 'Today', shapes: [] },
			{ id: 'p2', name: 'Target', shapes: [slideFrame('C', 100, 100)] },
		],
		settings: { nonOverlap: false, guides: false },
		language: 'en',
	} as Document,
	async play(page) {
		await openPanel(page)
		// A drag of "C" above "A": C, A, B.
		const first = await slideRow(page, 'A').boundingBox()
		if (!first) throw new Error('no row A')
		await dragSlideRow(page, 'C', first.y + 2)
		// Move up on "B": C, B, A.
		await slideButton(page, 'B', 'up').click()
		// Renamed from the panel: the Rename button goes to the slide first.
		await slideButton(page, 'A', 'rename').click()
		await page.keyboard.type('Intro')
		await page.keyboard.press('Enter')
		await page.getByRole('radio', { name: 'Cut', exact: true }).click()
		// The frame "B" deleted on the board: the panel goes to it, then its line selects it.
		await slideRow(page, 'B').click()
		const line = await page
			.locator('[data-part="frame"][data-shape="B"] rect')
			.first()
			.boundingBox()
		if (!line) throw new Error('the frame B is not drawn')
		await page.mouse.click(line.x + 1, line.y + line.height / 2)
		expect(await selectedIds(page)).toEqual(['B'])
		await page.keyboard.press('Delete')
		// The page "Target" duplicated, then the copy deleted.
		await pageAction(page, 'Target', 'duplicate')
		await page.keyboard.press('Escape')
		await pageAction(page, 'Target copy', 'delete')
		await page.getByTestId('delete-page-confirm').click()
		await page.keyboard.press('Escape')
		await undo(page)
		await undo(page)
		await redo(page)
	},
}

function sameWithin(a: unknown, b: unknown, tolerance: number, path = 'state'): string[] {
	if (typeof a === 'number' && typeof b === 'number') {
		return Math.abs(a - b) <= tolerance ? [] : [`${path}: ${a} vs ${b}`]
	}
	if (Array.isArray(a) && Array.isArray(b)) {
		if (a.length !== b.length) return [`${path}: length ${a.length} vs ${b.length}`]
		return a.flatMap((v, i) => sameWithin(v, b[i], tolerance, `${path}[${i}]`))
	}
	if (a && b && typeof a === 'object' && typeof b === 'object') {
		const keys = new Set([...Object.keys(a), ...Object.keys(b)])
		return [...keys].flatMap((k) =>
			sameWithin(
				(a as Record<string, unknown>)[k],
				(b as Record<string, unknown>)[k],
				tolerance,
				`${path}.${k}`,
			),
		)
	}
	return Object.is(a, b) ? [] : [`${path}: ${String(a)} vs ${String(b)}`]
}

/**
 * A fixture recorded before a field joined the document does not hold it, and the core reads it
 * with the default of that field. The comparison does the same, so that old fixtures stay valid
 * without being regenerated (foundations, design D3).
 */
function withDefaults<T extends { document: Document }>(state: T): T {
	const settings = {
		nonOverlap: true,
		memberNonOverlap: true,
		scaleMembers: true,
		shadows: true,
		grid: false,
		snap: false,
		guides: true,
		...state.document.settings,
	}
	// The mirror of the rule for a field that left the model: every fixture recorded `rotation`,
	// the radian field that no gesture ever set (`rotation`, design D10). The live document no
	// longer holds it and the core ignores it when a fixture is seeded, so the comparison drops it
	// from the recorded state and no fixture is regenerated.
	const shapes = state.document.shapes.map((shape) => {
		const { rotation: _gone, ...rest } = shape as Shape & { rotation?: number }
		return rest as Shape
	})
	return {
		...state,
		document: { nextId: 0, assets: [], ...state.document, settings, shapes },
	}
}

/**
 * A session with commands (spec `board-core`, "Commands replay identically"): a Base with two Crews
 * and five members, a `set`, a `move`, a failed command, an undo and a redo, all through the hook.
 */
const COMMANDS: Session = {
	name: 'commands',
	document: { shapes: [], settings: { nonOverlap: true } },
	async play(page) {
		await command(page, {
			op: 'create',
			kind: 'base',
			label: 'Acme',
			children: [
				{ kind: 'crewBar', label: 'Checkout', members: 2 },
				{ kind: 'crewPlatform', label: 'Payments', members: 3 },
			],
		})
		await command(page, { op: 'set', target: 'Checkout', label: 'Orders', kind: 'crewGovernance' })
		await command(page, { op: 'move', target: 'Acme', by: { dx: 120, dy: 40 } })
		await command(page, { op: 'create', kind: 'crewPlatfrom', in: 'Acme' })
		await undo(page)
		await redo(page)
	},
}

async function endState(page: Page) {
	return {
		document: await readDocument(page),
		history: await readHistory(page),
		selection: await selectedIds(page),
		camera: await readCamera(page),
	}
}

/**
 * Plays a session with real gestures and compares it with its fixture: the live end state within
 * the pointer coordinates of Chromium, and the replay of the committed events exactly. With
 * `UPDATE_FIXTURES=1` it records the fixture instead.
 */
async function verify(page: Page, session: Session): Promise<void> {
	await openEditor(page)
	await seed(page, session.document)
	await session.play(page)
	const recorded = {
		name: session.name,
		document: session.document,
		log: await eventLog(page),
		expected: await endState(page),
	}
	const file = `${DIR}${session.name}.json`
	if (UPDATE) {
		mkdirSync(DIR, { recursive: true })
		writeFileSync(file, `${JSON.stringify(recorded, null, 2)}\n`)
		return
	}
	const committed = JSON.parse(readFileSync(file, 'utf8')) as typeof recorded
	committed.expected = withDefaults(committed.expected)

	// The same real gestures still end where the committed session ended, up to the pointer
	// coordinates Chromium hands over (one document unit, far above what was measured).
	expect(
		sameWithin(recorded.expected, committed.expected, 1),
		`${session.name}: live session`,
	).toEqual([])

	// The committed events, replayed in a fresh page, reproduce it exactly.
	await page.reload()
	await page.waitForFunction(() => window.__e2e?.ready === true)
	await seed(page, committed.document)
	await page.evaluate((log) => window.__e2e?.replay(log), committed.log)
	expect(await endState(page), `${session.name}: replayed`).toEqual(committed.expected)
}

test.describe('Deterministic gesture replay', () => {
	test('Replay runs without a browser', async ({ page }) => {
		for (const session of SESSIONS) await verify(page, session)
	})

	test('Replay covers creation and deletion', async ({ page }) => {
		await verify(page, CREATION)
		// The session really created and deleted: what is replayed is not an empty document.
		const doc = await readDocument(page)
		expect(doc.nextId).toBeGreaterThanOrEqual(4)
		const committed = JSON.parse(readFileSync(`${DIR}${CREATION.name}.json`, 'utf8'))
		const types = (committed.log as { type: string }[]).map((e) => e.type)
		expect(types).toContain('setTool')
		expect(doc.shapes.map((s) => s.id)).toEqual(
			committed.expected.document.shapes.map((s: { id: string }) => s.id),
		)
	})
})

test.describe('Text edits and resizes replay identically', () => {
	test('Replay reproduces a session with text and resize', async ({ page }) => {
		await verify(page, POST_IT_TEXT)
		const doc = await readDocument(page)
		expect(doc.shapes).toHaveLength(1)
		expect(doc.shapes[0]).toMatchObject({ kind: 'postIt', text: 'Plan' })
		expect(await readHistory(page)).toEqual({ undo: 2, redo: 1 })
	})

	test('Replay with text needs no browser', async () => {
		const committed = JSON.parse(readFileSync(`${DIR}${POST_IT_TEXT.name}.json`, 'utf8'))
		const types = (committed.log as { type: string }[]).map((e) => e.type)
		expect(types).toContain('commitText')
		expect(types).toContain('textMeasured')
		expect(committed.expected.document.shapes[0].text).toBe('Plan')
	})
})

test.describe('The unFIX shapes replay identically', () => {
	test('Replay reproduces a session with shapes of each family', async ({ page }) => {
		await verify(page, UNFIX_SHAPES)
		const doc = await readDocument(page)
		const kinds = doc.shapes.map((s) => s.kind)
		for (const kind of [
			'forumRegional',
			'crewPlatform',
			'turfTeamOfTeams',
			'baseStronglyAligned',
		]) {
			expect(kinds).toContain(kind)
		}
		expect(doc.shapes.find((s) => s.kind === 'crewPlatform')?.text).toBe('Ops')
		// Four creations, a label and three resizes, of which two are undone and one redone.
		expect(await readHistory(page)).toEqual({ undo: 7, redo: 1 })
	})

	test('Replay of the unFIX shapes needs no browser', async () => {
		const committed = JSON.parse(readFileSync(`${DIR}${UNFIX_SHAPES.name}.json`, 'utf8'))
		const types = (committed.log as { type: string }[]).map((e) => e.type)
		expect(types).toContain('setTool')
		expect(types).toContain('commitText')
		expect(types).toContain('setMemberNonOverlap')
		// The member rule is off in the middle of the session and on at the end.
		expect(committed.expected.document.settings.memberNonOverlap).toBe(true)
	})
})

test.describe('Avatars replay identically', () => {
	test('Replay reproduces a session with avatars', async ({ page }) => {
		await verify(page, AVATARS)
		const doc = await readDocument(page)
		expect(doc.shapes.filter((s) => s.kind === 'avatar')).toHaveLength(1)
		expect(doc.shapes.find((s) => s.kind === 'avatar')).toMatchObject({
			avatar: { face: 'alien', lead: true },
			text: 'Bob',
		})
	})

	test('Replay of the avatars needs no browser', async () => {
		const committed = JSON.parse(readFileSync(`${DIR}${AVATARS.name}.json`, 'utf8'))
		const types = (committed.log as { type: string }[]).map((e) => e.type)
		for (const type of [
			'setAvatarFace',
			'setAvatarLead',
			'editSelection',
			'deleteSelection',
			'textExtent',
			'commitText',
		]) {
			expect(types, type).toContain(type)
		}
	})
})

test.describe('Selection and clipboard replay identically', () => {
	test('Replay reproduces a session with selection by region and the clipboard', async ({
		page,
	}) => {
		await verify(page, SELECTION_CLIPBOARD)
		const doc = await readDocument(page)
		// A and its copy, B and its paste: four Bases.
		expect(doc.shapes.filter((s) => s.kind === 'base')).toHaveLength(4)
		// Duplicate, copy-paste and cut are three steps of their own; two are undone and one redone.
		expect((await readHistory(page)).undo + (await readHistory(page)).redo).toBe(3)
	})

	test('Replay of the selection and the clipboard needs no browser', async () => {
		const committed = JSON.parse(readFileSync(`${DIR}${SELECTION_CLIPBOARD.name}.json`, 'utf8'))
		const events = committed.log as { type: string; fragment?: { shapes: unknown[] } }[]
		const types = events.map((e) => e.type)
		expect(types).toContain('paste')
		expect(types).toContain('deleteSelection')
		// The pasted fragment travels in the log: no clipboard and no codec are needed to replay.
		expect(events.find((e) => e.type === 'paste')?.fragment?.shapes.length).toBeGreaterThan(0)
		// A control press started the lasso.
		expect(
			events.some(
				(e) => e.type === 'pointerDown' && (e as { mods?: { ctrl?: boolean } }).mods?.ctrl,
			),
		).toBe(true)
	})
})

test.describe('The zoom controls replay identically', () => {
	test('Replay reproduces the zoom-controls session', async ({ page }) => {
		await verify(page, ZOOM_CONTROLS)
		const camera = await readCamera(page)
		expect(camera.zoom).toBe(1.5)
		// Board area 1152 by 720: the point at its centre stays at the centre at every level.
		expect(camera.x).toBeCloseTo(192, 6)
		expect(camera.y).toBeCloseTo(120, 6)
	})

	test('Replay of the camera inputs needs no browser', async () => {
		const committed = JSON.parse(readFileSync(`${DIR}${ZOOM_CONTROLS.name}.json`, 'utf8'))
		const types = (committed.log as { type: string }[]).map((e) => e.type)
		expect(types).toContain('zoomTo')
		expect(types).not.toContain('setCamera')
		expect(committed.expected.camera).toMatchObject({ zoom: 1.5 })
	})
})

test.describe('Pages replay identically', () => {
	test('Replay reproduces a session with pages', async ({ page }) => {
		await verify(page, PAGES)
		expect((await pageList(page)).pages.map((p) => p.name)).toEqual(['Target copy', 'Page 1'])
		expect(await currentPage(page)).not.toBe('page-0')
	})

	test('Replay with pages needs no browser', async () => {
		const committed = JSON.parse(readFileSync(`${DIR}${PAGES.name}.json`, 'utf8'))
		const types = (committed.log as { type: string }[]).map((e) => e.type)
		for (const type of [
			'createPage',
			'renamePage',
			'switchPage',
			'duplicatePage',
			'reorderPage',
			'deletePage',
		]) {
			expect(types, type).toContain(type)
		}
		// The starting document has no page list; the recorded end holds two pages.
		expect(committed.document).not.toHaveProperty('pages')
		expect(committed.expected.document.pages).toHaveLength(2)
	})

	test('A session recorded before the pages replays unchanged', async ({ page }) => {
		const before = [
			'stopped-drag',
			'full-session',
			'creation-and-deletion',
			'unfix-shapes',
			'post-it-text',
			'avatars',
			'selection-clipboard',
			'zoom-controls',
		]
		await openEditor(page)
		for (const name of before) {
			const committed = JSON.parse(readFileSync(`${DIR}${name}.json`, 'utf8'))
			expect(committed.document, name).not.toHaveProperty('pages')
			expect(committed.expected.document, name).not.toHaveProperty('pages')
			await page.reload()
			await page.waitForFunction(() => window.__e2e?.ready === true)
			await seed(page, committed.document)
			await page.evaluate((log) => window.__e2e?.replay(log), committed.log)
			expect(await endState(page), name).toEqual(withDefaults(committed.expected))
			expect((await pageList(page)).pages, name).toEqual([{ id: 'page-0', name: 'Page 1' }])
		}
	})
})

test.describe('Stacking commands replay identically', () => {
	test('Replay reproduces a session that reorders the free stack', async ({ page }) => {
		await verify(page, STACKING)
		const kinds = (await readDocument(page)).shapes.map((s) => s.kind)
		expect(kinds).toEqual(['postIt', 'postIt', 'text'])
		expect((await selectedIds(page)).length).toBe(2)
	})

	test('Replay of the stacking commands needs no browser', async () => {
		const committed = JSON.parse(readFileSync(`${DIR}${STACKING.name}.json`, 'utf8'))
		const log = committed.log as { type: string; command?: string }[]
		expect(log.map((e) => e.type)).toContain('contextPress')
		expect(log.filter((e) => e.type === 'arrange').map((e) => e.command)).toEqual([
			'bringToFront',
			'sendToBack',
			'bringForward',
			'sendBackward',
		])
	})
})

test.describe('A session with connectors replays without a browser', () => {
	type Joint = { connector?: { points: [number, number][] } }

	test('Replay reproduces a session with connectors', async ({ page }) => {
		await verify(page, CONNECTORS)
		const doc = await readDocument(page)
		const joints = doc.shapes.filter((s) => s.kind === 'connector') as (Shape & Joint)[]
		// k2 went with the Crew bar it was attached to.
		expect(joints.map((s) => s.id)).toEqual(['k1', 'k3'])
		for (const j of joints) expect(j.connector?.points.length ?? 0).toBeGreaterThanOrEqual(2)
	})

	test('Replay of the connectors needs no browser', async () => {
		const file = `${DIR}${CONNECTORS.name}.json`
		expect(existsSync(file), 'the connectors fixture is recorded').toBe(true)
		const committed = JSON.parse(readFileSync(file, 'utf8'))
		const log = committed.log as { type: string; key?: string }[]
		// The Crew bar is deleted by the key, which the log holds as a key press.
		expect(log.some((e) => e.type === 'keyDown' && e.key === 'Delete')).toBe(true)
		const joints = (committed.expected.document.shapes as (Shape & Joint)[]).filter(
			(s) => s.kind === 'connector',
		)
		expect(joints).toHaveLength(2)
		for (const j of joints) expect(j.connector?.points.length ?? 0).toBeGreaterThanOrEqual(2)
	})
})

test.describe('A session that draws connectors replays without a browser', () => {
	type Joint = { connector?: { points: [number, number][] } }
	const file = `${DIR}${CONNECTORS_DRAW.name}.json`

	test('Replay reproduces a session that draws connectors', async ({ page }) => {
		if (!UPDATE) expect(existsSync(file), 'the connectors-draw fixture is recorded').toBe(true)
		await verify(page, CONNECTORS_DRAW)
		const doc = await readDocument(page)
		const joints = doc.shapes.filter((s) => s.kind === 'connector') as (Shape & Joint)[]
		expect(joints).toHaveLength(2)
		for (const j of joints) expect(j.connector?.points.length ?? 0).toBeGreaterThanOrEqual(2)
	})

	test('Replay of a drawing session needs no browser', async () => {
		expect(existsSync(file), 'the connectors-draw fixture is recorded').toBe(true)
		const committed = JSON.parse(readFileSync(file, 'utf8'))
		const joints = (committed.expected.document.shapes as (Shape & Joint)[]).filter(
			(s) => s.kind === 'connector',
		)
		expect(joints).toHaveLength(2)
		for (const j of joints) expect(j.connector?.points.length ?? 0).toBeGreaterThanOrEqual(2)
	})
})

test.describe('A session with frames replays without a browser', () => {
	const file = `${DIR}${FRAMES.name}.json`

	test('Replay reproduces a session with frames', async ({ page }) => {
		if (!UPDATE) expect(existsSync(file), 'the frames fixture is recorded').toBe(true)
		await verify(page, FRAMES)
		const frames = (await readDocument(page)).shapes.filter((s) => s.kind === 'frame')
		expect(frames.map((f) => f.name)).toEqual(['Frame 1', 'Intro'])
	})

	test('Replay of a frames session needs no browser', async () => {
		expect(existsSync(file), 'the frames fixture is recorded').toBe(true)
		const committed = JSON.parse(readFileSync(file, 'utf8'))
		const log = committed.log as { type: string }[]
		for (const type of ['nameExtent', 'renameFrame', 'setFrameRatio'])
			expect(
				log.some((e) => e.type === type),
				type,
			).toBe(true)
	})
})

test.describe('A session with slides replays without a browser', () => {
	const file = `${DIR}${PRESENTATION.name}.json`

	test('Replay reproduces a session with slides', async ({ page }) => {
		if (!UPDATE) expect(existsSync(file), 'the presentation fixture is recorded').toBe(true)
		await verify(page, PRESENTATION)
		const doc = await readDocument(page)
		expect(doc.settings?.transition).toBe('cut')
		expect(doc.presentation?.length).toBeGreaterThanOrEqual(3)
	})

	test('Replay of a slides session needs no browser', async () => {
		expect(existsSync(file), 'the presentation fixture is recorded').toBe(true)
		const committed = JSON.parse(readFileSync(file, 'utf8'))
		const log = committed.log as { type: string }[]
		for (const type of [
			'reorderSlide',
			'renameFrame',
			'setTransition',
			'duplicatePage',
			'deletePage',
		])
			expect(
				log.some((e) => e.type === type),
				type,
			).toBe(true)
	})
})

test.describe('Commands replay identically', () => {
	test('Replay reproduces a session with commands', async ({ page }) => {
		await verify(page, COMMANDS)
		const doc = await readDocument(page)
		expect(doc.shapes.filter((s) => s.kind === 'avatar')).toHaveLength(5)
		const committed = JSON.parse(readFileSync(`${DIR}${COMMANDS.name}.json`, 'utf8'))
		const types = (committed.log as { type: string }[]).map((e) => e.type)
		expect(types.filter((t) => t === 'command')).toHaveLength(4)
	})

	test('Replay of commands is repeatable', async ({ page }) => {
		const committed = JSON.parse(readFileSync(`${DIR}${COMMANDS.name}.json`, 'utf8'))
		const once = async () => {
			await openEditor(page)
			await seed(page, committed.document)
			await page.evaluate((log) => window.__e2e?.replay(log), committed.log)
			return endState(page)
		}
		const first = await once()
		const second = await once()
		expect(second).toEqual(first)
		expect(first).toEqual(withDefaults(committed.expected))
	})
})

test.describe('The patches of a session rebuild its document', () => {
	test('Each parity session rebuilds its document in Chromium', async ({ page }) => {
		const files = readdirSync(DIR)
			.filter((f) => f.endsWith('.json'))
			.sort()
		expect(files.length).toBeGreaterThanOrEqual(2)
		await openEditor(page)
		for (const file of files) {
			const fixture = JSON.parse(readFileSync(`${DIR}${file}`, 'utf8')) as {
				name: string
				document: Document
				camera?: Camera
				log: Input[]
			}
			await seed(page, fixture.document)
			const start = content(await readDocument(page))
			if (fixture.camera) await setCamera(page, fixture.camera)
			await page.evaluate((log) => window.__e2e?.replay(log), fixture.log)
			const replayed = content(await readDocument(page))
			const made = await patches(page)
			expect(made.length === 0, `${fixture.name}: patches`).toBe(
				JSON.stringify(replayed) === JSON.stringify(start),
			)
			await seed(page, fixture.document)
			for (const [i, patch] of made.entries()) await applyPatch(page, patch, i + 1)
			expect(content(await readDocument(page)), `${fixture.name}: content`).toEqual(replayed)
		}
	})
})
