import { type Browser, expect, type Page, test } from '@playwright/test'
import {
	avatar,
	buildTtufx,
	centerOf,
	chooseLanguage,
	click,
	drag,
	drawnOrder,
	editingId,
	editorText,
	eventLog,
	fontFamilyOf,
	fontSizeOf,
	letterBox,
	lettersOf,
	make,
	moveTo,
	openEditor,
	openEditorFor,
	openFile,
	part,
	press,
	pressEscape,
	pressedTools,
	readCamera,
	readHistory,
	readShape,
	readShapes,
	readTtufx,
	redo,
	release,
	saveFile,
	screenBox,
	screenBoxOf,
	seed,
	selectedIds,
	setCamera,
	setTextSizes,
	settingsWithSizes,
	textBoxOf,
	textClipped,
	textColorOf,
	toScreen,
	undo,
	wheel,
} from './helpers'

const HERE = { x: 640, y: 360 }
const SETTINGS = { nonOverlap: true, memberNonOverlap: true }

/** The first family of a computed `font-family`, without its quotes. */
function firstFamily(stack: string | null): string {
	return (stack ?? '').split(',')[0]?.replace(/["']/g, '').trim() ?? ''
}

/** What the page drew for an avatar, read from the drawing and not from the document. */
async function drawn(
	page: Page,
	id: string,
): Promise<{ face: string | null; role: string | null }> {
	const group = page.getByTestId(`shape-${id}`)
	return {
		face: await group.getAttribute('data-face'),
		role: await group.getAttribute('data-role'),
	}
}

/** Creates an avatar with its tile, as the user would, and returns its id. */
async function makeAvatar(page: Page, at = HERE): Promise<string> {
	return make(page, 'avatar', at)
}

/** Seeds a document of avatars (and nothing else) with the Base rule on. */
async function seedAvatars(page: Page, ...shapes: ReturnType<typeof avatar>[]): Promise<void> {
	await seed(page, { shapes, settings: SETTINGS })
}

/** Presses the pointer at a client point, in pixels. */
async function clickClient(page: Page, p: { x: number; y: number }): Promise<void> {
	await page.mouse.click(p.x, p.y)
}

/** The middle of the letters of a name, in client pixels. */
async function nameCenter(page: Page, id: string): Promise<{ x: number; y: number }> {
	const box = await letterBox(page, id)
	if (!box) throw new Error(`no name is drawn for ${id}`)
	return { x: box.x + box.w / 2, y: box.y + box.h / 2 }
}

/** A client point `dx` document units to the right of the middle of a name. */
async function besideName(page: Page, id: string, dx: number) {
	const c = await nameCenter(page, id)
	const zoom = (await readCamera(page)).zoom
	return { x: c.x + dx * zoom, y: c.y }
}

/** Selects a shape with a click on its middle, then leaves nothing else to do. */
async function selectByClick(page: Page, id: string): Promise<void> {
	await click(page, await centerOf(page, id))
}

/** Waits until the page has told the core how big the name of `id` is drawn. */
async function waitForExtent(page: Page, id: string): Promise<void> {
	await page.waitForFunction(
		(shapeId) => window.__e2e?.eventLog().some((i) => i.type === 'textExtent' && i.id === shapeId),
		id,
	)
}

/** Opens the name field of the selected avatar with Enter, replaces the name and ends with Enter. */
async function rename(page: Page, name: string): Promise<void> {
	await page.keyboard.press('Enter')
	await page.getByTestId('text-editor-input').waitFor()
	await page.keyboard.press('ControlOrMeta+a')
	if (name === '') await page.keyboard.press('Backspace')
	else await page.keyboard.type(name)
	await page.keyboard.press('Enter')
	await page.getByTestId('text-editor').waitFor({ state: 'detached' })
}

test.beforeEach(async ({ page }) => {
	await openEditor(page)
})

test.describe('An avatar is a member shape with a smiley', () => {
	test('A click creates a default avatar', async ({ page }) => {
		const id = await makeAvatar(page)
		const shape = await readShape(page, id)
		expect(shape).toMatchObject({ kind: 'avatar', w: 20, h: 20 })
		expect(shape.avatar).toEqual({ face: 'grinning-face' })
		expect(shape.text).toBeUndefined()
		expect(await centerOf(page, id)).toEqual(HERE)
		expect(await selectedIds(page)).toEqual([id])
		expect(await pressedTools(page)).toEqual([])
		expect(await drawn(page, id)).toEqual({ face: 'grinning-face', role: 'member' })
		expect((await readHistory(page)).undo).toBe(1)
	})

	test('The four avatar tiles create their face and role', async ({ page }) => {
		const expected = [
			['avatar', 'grinning-face', false],
			['avatarSlightlySmiling', 'slightly-smiling-face', false],
			['avatarRobot', 'robot-01', false],
			['avatarLead', 'smiling-face-with-smiling-eyes', true],
		] as const
		for (const [kind, face, lead] of expected) {
			const id = await make(page, kind, { x: HERE.x, y: HERE.y })
			const shape = await readShape(page, id)
			expect(shape.kind, kind).toBe(kind)
			expect(shape.avatar?.face, kind).toBe(face)
			expect(shape.avatar?.lead === true, kind).toBe(lead)
			expect(shape.w, kind).toBe(20)
			expect(shape.h, kind).toBe(20)
			expect(await drawn(page, id), kind).toEqual({
				face,
				role: lead ? 'lead' : 'member',
			})
		}
	})

	test('The robot tile creates a robot avatar', async ({ page }) => {
		const id = await make(page, 'avatarRobot', HERE)
		const shape = await readShape(page, id)
		expect(shape).toMatchObject({ kind: 'avatarRobot', w: 20, h: 20 })
		expect(shape.avatar).toEqual({ face: 'robot-01' })
		expect(shape.text).toBeUndefined()
		expect(await centerOf(page, id)).toEqual(HERE)
		expect(await selectedIds(page)).toEqual([id])
		expect(await pressedTools(page)).toEqual([])
		expect(await drawn(page, id)).toEqual({ face: 'robot-01', role: 'member' })
	})

	test('A robot avatar behaves like any avatar', async ({ page }) => {
		const baseId = await make(page, 'baseStronglyAligned', HERE)
		const id = await make(page, 'avatarRobot', HERE)
		const size = async () => {
			const shape = await readShape(page, id)
			return [shape.w, shape.h]
		}
		expect((await readShape(page, id)).parent).toBe(baseId)
		await rename(page, 'Bot')
		expect((await readShape(page, id)).text).toBe('Bot')
		expect(await size()).toEqual([20, 20])
		await waitForExtent(page, id)
		const before = await readShape(page, id)
		await drag(page, HERE, { x: HERE.x + 50, y: HERE.y })
		const after = await readShape(page, id)
		expect(after.x).toBeCloseTo(before.x + 50, 0)
		expect(after.parent).toBe(baseId)
		expect(await size()).toEqual([20, 20])
		await page.getByTestId('avatar-role').click()
		expect(await drawn(page, id)).toEqual({ face: 'robot-01', role: 'lead' })
		await expect(part(page, id, 'disc')).toHaveAttribute('fill', '#d8d8d8')
		expect(await size()).toEqual([20, 20])
		await page.getByTestId('avatar-delete').click()
		expect((await readShapes(page)).find((s) => s.id === id)).toBeUndefined()
		await expect(page.getByTestId(`shape-${id}`)).toHaveCount(0)
	})

	test('A file written before this change keeps its Smiling avatar', async ({ page }) => {
		const old = { ...avatar('V', 300, 200, { face: 'smiling-face' }), kind: 'avatarSmiling' }
		const opened = await openFile(
			page,
			buildTtufx({ document: { shapes: [old], settings: SETTINGS } }),
		)
		expect(await drawn(opened, 'V')).toEqual({ face: 'smiling-face', role: 'member' })
		await selectByClick(opened, 'V')
		await expect(opened.getByTestId('avatar-toolbar')).toBeVisible()
		await opened.getByTestId('avatar-face').click()
		await opened.getByTestId('avatar-face-alien').click()
		const saved = await saveFile(opened)
		const shape = readTtufx(saved.bytes).document.shapes.find((s) => s.id === 'V')
		expect(shape?.kind).toBe('avatarSmiling')
		expect(shape?.avatar?.face).toBe('alien')
		await expect(opened.getByTestId('palette-avatarSmiling')).toHaveCount(0)
	})

	test('The Lead avatar tile creates a Lead avatar', async ({ page }) => {
		const id = await make(page, 'avatarLead', HERE)
		await expect(part(page, id, 'disc')).toHaveAttribute('fill', '#d8d8d8')
		await expect(part(page, id, 'ring')).toHaveCount(2)
		await expect(page.getByTestId('avatar-role')).toHaveAttribute('aria-pressed', 'true')
	})

	test('An avatar of an older file keeps its kind, face and role', async ({ page }) => {
		const opened = await openFile(
			page,
			buildTtufx({
				document: {
					shapes: [avatar('V', 300, 200, { face: 'alien' })],
					settings: SETTINGS,
				},
			}),
		)
		const shape = await readShape(opened, 'V')
		expect(shape.kind).toBe('avatar')
		expect(shape.avatar).toEqual({ face: 'alien' })
		expect(await drawn(opened, 'V')).toEqual({ face: 'alien', role: 'member' })
	})

	test('An avatar created on a Base belongs to it', async ({ page }) => {
		const baseId = await make(page, 'baseStronglyAligned', HERE)
		const id = await makeAvatar(page)
		expect((await readShape(page, id)).parent).toBe(baseId)
		const before = await readShape(page, id)
		await drag(page, { x: HERE.x, y: HERE.y - 200 }, { x: HERE.x + 60, y: HERE.y - 200 })
		const after = await readShape(page, id)
		expect(after.x).toBeCloseTo(before.x + 60, 0)
	})

	test('An avatar created on a Crew is contained by the Crew', async ({ page }) => {
		const baseId = await make(page, 'baseStronglyAligned', HERE)
		const crewId = await make(page, 'crewBar', HERE)
		expect((await readShape(page, crewId)).parent).toBe(baseId)
		const id = await makeAvatar(page)
		expect((await readShape(page, id)).parent).toBe(crewId)
	})

	test('An avatar follows its Crew', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'C', kind: 'crewBar', x: 400, y: 300, w: 300, h: 44 },
				avatar('V1', 450, 312, { parent: 'C' }),
				avatar('V2', 520, 312, { parent: 'C' }),
			],
			settings: SETTINGS,
		})
		// A point of the bar away from both avatars.
		await drag(page, { x: 680, y: 322 }, { x: 740, y: 322 })
		expect(await readShape(page, 'V1')).toMatchObject({ x: 510 })
		expect(await readShape(page, 'V2')).toMatchObject({ x: 580 })
	})

	test('An avatar is drawn in front of a Crew', async ({ page }) => {
		const crewId = await make(page, 'crewCapability', HERE)
		const id = await makeAvatar(page)
		const order = await drawnOrder(page)
		expect(order.indexOf(crewId)).toBeLessThan(order.indexOf(id))
		await click(page, { x: 100, y: 100 })
		expect(await selectedIds(page)).toEqual([])
		await click(page, HERE)
		expect(await selectedIds(page)).toEqual([id])
	})

	test('An avatar is drawn behind a post-it', async ({ page }) => {
		const id = await makeAvatar(page)
		const postItId = await make(page, 'postIt', HERE)
		const order = await drawnOrder(page)
		expect(order.indexOf(id)).toBeLessThan(order.indexOf(postItId))
	})

	test('An avatar can be moved', async ({ page }) => {
		const id = await makeAvatar(page)
		await drag(page, HERE, { x: HERE.x + 120, y: HERE.y + 40 })
		expect(await centerOf(page, id)).toEqual({ x: HERE.x + 120, y: HERE.y + 40 })
	})

	test('An avatar shows no resize handle', async ({ page }) => {
		const id = await makeAvatar(page)
		expect(await selectedIds(page)).toEqual([id])
		await expect(page.locator('[data-testid^="handle-"]')).toHaveCount(0)
		await expect(page.getByTestId('handle-hit-br')).toHaveCount(0)
	})

	test('An avatar cannot be resized by a drag on its edge', async ({ page }) => {
		const id = await makeAvatar(page)
		const s = await readShape(page, id)
		const edge = { x: s.x + s.w, y: s.y + s.h / 2 }
		await drag(page, edge, { x: edge.x + 80, y: edge.y })
		const after = await readShape(page, id)
		expect([after.w, after.h]).toEqual([20, 20])
		expect(after.x).toBeCloseTo(s.x + 80, 0)
	})

	test('Nothing changes the size', async ({ page }) => {
		const id = await makeAvatar(page)
		let reader = page
		const size = async () => {
			const s = await readShape(reader, id)
			return [s.w, s.h]
		}
		await page.getByTestId('avatar-face').click()
		await page.getByTestId('avatar-face-alien').click()
		await page.getByTestId('avatar-role').click()
		await rename(page, 'Alice')
		expect(await size()).toEqual([20, 20])
		for (let i = 0; i < 3; i++) await undo(page)
		expect(await size()).toEqual([20, 20])
		for (let i = 0; i < 3; i++) await redo(page)
		expect(await size()).toEqual([20, 20])
		const saved = await saveFile(page)
		expect(readTtufx(saved.bytes).document.shapes[0]).toMatchObject({ w: 20, h: 20 })
		reader = await openFile(page, saved.bytes)
		expect(await size()).toEqual([20, 20])
	})

	test('An avatar read from a file keeps its size', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300))
		const size = async (reader: Page) => {
			const s = await readShape(reader, 'V')
			return [s.w, s.h]
		}
		expect(await size(page)).toEqual([40, 40])
		await selectByClick(page, 'V')
		const s = await readShape(page, 'V')
		const edge = { x: s.x + s.w, y: s.y + s.h / 2 }
		await drag(page, edge, { x: edge.x + 80, y: edge.y })
		expect(await size(page)).toEqual([40, 40])
		await page.getByTestId('avatar-face').click()
		await page.getByTestId('avatar-face-alien').click()
		await page.getByTestId('avatar-role').click()
		await rename(page, 'Alice')
		expect(await size(page)).toEqual([40, 40])
		for (let i = 0; i < 3; i++) await undo(page)
		expect(await size(page)).toEqual([40, 40])
		for (let i = 0; i < 3; i++) await redo(page)
		expect(await size(page)).toEqual([40, 40])
		const saved = await saveFile(page)
		expect(readTtufx(saved.bytes).document.shapes[0]).toMatchObject({ w: 40, h: 40 })
		const opened = await openFile(page, saved.bytes)
		expect(await size(opened)).toEqual([40, 40])
	})
})

test.describe('An avatar is drawn as a smiley on a disc', () => {
	test('A Member avatar has a white disc', async ({ page }) => {
		const id = await makeAvatar(page)
		const disc = part(page, id, 'disc')
		await expect(disc).toHaveAttribute('fill', '#ffffff')
		await expect(part(page, id, 'ring')).toHaveCount(0)
		await expect(part(page, id, 'face')).toHaveCount(1)
		await expect(part(page, id, 'face')).toHaveAttribute('data-glyph', 'grinning-face')
	})

	test('A Lead avatar has a grey disc and a double ring', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300, { lead: true }))
		await expect(part(page, 'V', 'disc')).toHaveAttribute('fill', '#d8d8d8')
		const rings = part(page, 'V', 'ring')
		await expect(rings).toHaveCount(2)
		for (const ring of await rings.all()) await expect(ring).toHaveAttribute('stroke', '#000')
		expect(await drawn(page, 'V')).toEqual({ face: 'grinning-face', role: 'lead' })
	})

	test('The face does not change the disc', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300, { lead: true }))
		await selectByClick(page, 'V')
		await page.getByTestId('avatar-face').click()
		await page.getByTestId('avatar-face-alien').click()
		await expect(page.getByTestId('shape-V')).toHaveAttribute('data-face', 'alien')
		await expect(part(page, 'V', 'disc')).toHaveAttribute('fill', '#d8d8d8')
		await expect(part(page, 'V', 'ring')).toHaveCount(2)
	})

	test('A robot is drawn like a smiley', async ({ page }) => {
		const smiley = await makeAvatar(page, { x: HERE.x - 60, y: HERE.y })
		const robot = await make(page, 'avatarRobot', { x: HERE.x + 60, y: HERE.y })
		await expect(part(page, robot, 'disc')).toHaveAttribute('fill', '#ffffff')
		await expect(part(page, robot, 'ring')).toHaveCount(0)
		await expect(part(page, robot, 'face')).toHaveAttribute('data-glyph', 'robot-01')
		// The frame of the face (its size and its place on the disc), not the painted content: a robot
		// does not fill its 32 by 32 box the way a smiley does.
		const frame = async (id: string) =>
			part(page, id, 'face').evaluate((n) =>
				['x', 'y', 'width', 'height'].map((name) => Number(n.getAttribute(name))),
			)
		expect(await frame(robot)).toEqual(await frame(smiley))
		expect((await frame(robot))[2]).toBeCloseTo(14, 5)
	})

	test('A robot on a Lead disc', async ({ page }) => {
		const id = await make(page, 'avatarRobot', HERE)
		await page.getByTestId('avatar-role').click()
		await expect(part(page, id, 'disc')).toHaveAttribute('fill', '#d8d8d8')
		await expect(part(page, id, 'ring')).toHaveCount(2)
		await expect(part(page, id, 'face')).toHaveAttribute('data-glyph', 'robot-01')
	})

	test('An unknown face is drawn as the default face', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300, { face: 'no-such-face' }))
		await expect(page.getByTestId('shape-V')).toHaveAttribute('data-face', 'no-such-face')
		await expect(part(page, 'V', 'face')).toHaveAttribute('data-glyph', 'grinning-face')
		const saved = await saveFile(page)
		expect(readTtufx(saved.bytes).document.shapes[0]?.avatar?.face).toBe('no-such-face')
	})

	test('An avatar with no name is hit on its disc only', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300))
		// Just under the disc: 10 document units below its bottom edge.
		await click(page, { x: 620, y: 350 })
		expect(await selectedIds(page)).toEqual([])
		await click(page, { x: 620, y: 320 })
		expect(await selectedIds(page)).toEqual(['V'])
	})

	test('A named avatar is hit on its name', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300, { text: 'Alice' }))
		await waitForExtent(page, 'V')
		await clickClient(page, await nameCenter(page, 'V'))
		expect(await selectedIds(page)).toEqual(['V'])
		await expect(page.getByTestId('avatar-toolbar')).toBeVisible()
	})

	test('A click beside a short name does not select', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300, { text: 'Al' }))
		await waitForExtent(page, 'V')
		await clickClient(page, await besideName(page, 'V', 30))
		expect(await selectedIds(page)).toEqual([])
	})

	test('The clickable box follows a longer name', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300, { text: 'Al' }))
		await waitForExtent(page, 'V')
		await selectByClick(page, 'V')
		await rename(page, 'Alexandra Martin')
		await click(page, { x: 100, y: 100 })
		expect(await selectedIds(page)).toEqual([])
		await clickClient(page, await besideName(page, 'V', 30))
		expect(await selectedIds(page)).toEqual(['V'])
	})

	test('A name read from a file is clickable', async ({ page }) => {
		const document = { shapes: [avatar('V', 600, 300, { text: 'Alice' })], settings: SETTINGS }
		const opened = await openFile(page, buildTtufx({ document }))
		await waitForExtent(opened, 'V')
		await clickClient(opened, await nameCenter(opened, 'V'))
		expect(await selectedIds(opened)).toEqual(['V'])
	})

	test('A name given back by undo is clickable', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300, { text: 'Alice' }))
		await selectByClick(page, 'V')
		await rename(page, '')
		await expect(page.getByTestId('text-V')).toHaveCount(0)
		await undo(page)
		await expect(page.getByTestId('text-V')).toHaveCount(1)
		await click(page, { x: 100, y: 100 })
		expect(await selectedIds(page)).toEqual([])
		await page.waitForFunction(
			() => (window.__e2e?.eventLog().filter((i) => i.type === 'textExtent').length ?? 0) >= 1,
		)
		await clickClient(page, await nameCenter(page, 'V'))
		expect(await selectedIds(page)).toEqual(['V'])
	})

	test('The clickable box does not depend on the zoom', async ({ page }) => {
		await seedAvatars(page, avatar('V', 300, 200, { text: 'Al' }))
		await waitForExtent(page, 'V')
		await setCamera(page, { x: 0, y: 0, zoom: 2 })
		await clickClient(page, await besideName(page, 'V', 30))
		expect(await selectedIds(page)).toEqual([])
		await clickClient(page, await nameCenter(page, 'V'))
		expect(await selectedIds(page)).toEqual(['V'])
	})

	test('The outline stays the disc', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300, { text: 'Alice' }))
		await waitForExtent(page, 'V')
		await clickClient(page, await nameCenter(page, 'V'))
		expect(await selectedIds(page)).toEqual(['V'])
		const outline = await page.getByTestId('selection-V').locator('*').first().boundingBox()
		expect(outline?.width).toBeCloseTo(40, -1)
		expect(outline?.height).toBeCloseTo(40, -1)
	})
})

test.describe('The page reports the drawn size of a name', () => {
	/** The sizes the page reported to the core, from the log of the inputs it sent. */
	async function reported(page: Page) {
		const log = await eventLog(page)
		return log.flatMap((i) => (i.type === 'textExtent' ? [i] : []))
	}

	test('A short name is reported at the size of its letters', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300, { text: 'Al' }))
		await waitForExtent(page, 'V')
		const [extent, ...others] = await reported(page)
		expect(others).toEqual([])
		expect(extent).toMatchObject({ id: 'V', text: 'Al' })
		const box = await letterBox(page, 'V')
		expect(Math.abs((extent?.width ?? 0) - (box?.w ?? 0))).toBeLessThan(1.5)
		// One line of 8 units at the line height of the text.
		expect(Math.abs((extent?.height ?? 0) - 10.4)).toBeLessThan(1)
	})

	test('A long name is reported cut at the field', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300, { text: 'W'.repeat(80) }))
		await waitForExtent(page, 'V')
		const [extent] = await reported(page)
		expect(extent?.width).toBe(96)
		expect(Math.abs((extent?.height ?? 0) - 10.4)).toBeLessThan(1)
	})

	test('A name written by the user is reported once', async ({ page }) => {
		const id = await makeAvatar(page)
		expect(await reported(page)).toEqual([])
		await rename(page, 'Alice')
		await waitForExtent(page, id)
		const all = await reported(page)
		expect(all).toHaveLength(1)
		expect(all[0]).toMatchObject({ id, text: 'Alice' })
	})
})

test.describe('An avatar has an optional name under its disc', () => {
	/** Opens the name field with the Name button of the toolbar of the selected avatar. */
	async function openWithButton(page: Page): Promise<void> {
		await page.getByTestId('avatar-name').click()
		await page.getByTestId('text-editor-input').waitFor()
	}

	/** The text of the open name field. */
	const field = (page: Page) => page.getByTestId('text-editor-input')

	test('The Name button opens the field', async ({ page }) => {
		const id = await makeAvatar(page)
		await page.getByTestId('avatar-name').click()
		expect(await editingId(page)).toBe(id)
		await expect(field(page)).toBeFocused()
		await expect(page.getByTestId('avatar-toolbar')).toHaveCount(0)
	})

	test('A double click opens the field', async ({ page }) => {
		const id = await makeAvatar(page)
		await click(page, { x: 100, y: 100 })
		const at = await toScreen(page, HERE)
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe(id)
		expect(await selectedIds(page)).toEqual([id])
	})

	test('A double click on the name opens the field', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300, { text: 'Alice' }))
		await waitForExtent(page, 'V')
		const at = await nameCenter(page, 'V')
		await page.mouse.dblclick(at.x, at.y)
		expect(await editingId(page)).toBe('V')
		expect(await editorText(page)).toBe('Alice')
		expect(await selectedIds(page)).toEqual(['V'])
	})

	test('Enter opens the field of the selected avatar', async ({ page }) => {
		const id = await makeAvatar(page)
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBe(id)
		await expect(field(page)).toBeFocused()
	})

	test('An avatar never named draws nothing under it', async ({ page }) => {
		const id = await makeAvatar(page)
		expect((await readShape(page, id)).text).toBeUndefined()
		await expect(page.getByTestId(`text-${id}`)).toHaveCount(0)
	})

	test('Opening and leaving the field does not create a name', async ({ page }) => {
		const id = await makeAvatar(page)
		const steps = (await readHistory(page)).undo
		await openWithButton(page)
		await pressEscape(page)
		expect((await readShape(page, id)).text).toBeUndefined()
		await expect(page.getByTestId(`text-${id}`)).toHaveCount(0)
		expect((await readHistory(page)).undo).toBe(steps)
	})

	test('A written name is drawn under the disc', async ({ page }) => {
		const id = await makeAvatar(page)
		await openWithButton(page)
		await page.keyboard.type('Alice')
		await page.keyboard.press('Enter')
		expect((await readShape(page, id)).text).toBe('Alice')
		const disc = await screenBox(page, id)
		const box = await letterBox(page, id)
		if (!box) throw new Error('no name is drawn')
		expect(box.y).toBeGreaterThanOrEqual(disc.y + disc.h)
		expect(Math.abs(box.x + box.w / 2 - (disc.x + disc.w / 2))).toBeLessThan(2)
		expect(await selectedIds(page)).toEqual([id])
		await expect(page.getByTestId('avatar-toolbar')).toBeVisible()
	})

	test('A name read from a file is drawn at 8', async ({ page }) => {
		const document = { shapes: [avatar('V', 600, 300, { text: 'Alice' })], settings: SETTINGS }
		const opened = await openFile(page, buildTtufx({ document }))
		await expect(opened.getByTestId('text-V')).toHaveCount(1)
		expect(await fontSizeOf(opened, 'V')).toBe(8)
		const shape = await readShape(opened, 'V')
		expect([shape.w, shape.h]).toEqual([40, 40])
	})

	test('Enter ends the name', async ({ page }) => {
		const id = await makeAvatar(page)
		await openWithButton(page)
		await page.keyboard.type('Alice')
		await page.keyboard.press('Enter')
		expect(await editingId(page)).toBeNull()
		await expect(page.getByTestId('text-editor')).toHaveCount(0)
		expect((await readShape(page, id)).text).not.toMatch(/\n/)
	})

	test('A pasted line break becomes a space', async ({ page }) => {
		const id = await makeAvatar(page)
		await openWithButton(page)
		await field(page).evaluate((el) => {
			const data = new DataTransfer()
			data.setData('text/plain', 'Alice\nMartin')
			el.dispatchEvent(
				new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
			)
		})
		await page.keyboard.press('Enter')
		expect((await readShape(page, id)).text).toBe('Alice Martin')
	})

	test('Escape keeps the name', async ({ page }) => {
		const id = await makeAvatar(page)
		await openWithButton(page)
		await page.keyboard.type('Alice')
		await pressEscape(page)
		expect(await editingId(page)).toBeNull()
		expect((await readShape(page, id)).text).toBe('Alice')
		expect(await selectedIds(page)).toEqual([id])
	})

	test('A click on the canvas keeps the name', async ({ page }) => {
		const id = await makeAvatar(page)
		await openWithButton(page)
		await page.keyboard.type('Alice')
		await click(page, { x: 100, y: 100 })
		expect(await editingId(page)).toBeNull()
		expect((await readShape(page, id)).text).toBe('Alice')
		expect(await selectedIds(page)).toEqual([])
	})

	test('Emptying the name removes it', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300, { text: 'Alice' }))
		await selectByClick(page, 'V')
		await rename(page, '')
		expect((await readShape(page, 'V')).text).toBeUndefined()
		await expect(page.getByTestId('text-V')).toHaveCount(0)
	})

	test('Characters of the format stay as typed', async ({ page }) => {
		const typed = '*a* # [b](c)'
		const id = await makeAvatar(page)
		await openWithButton(page)
		await page.keyboard.type(typed)
		await page.keyboard.press('Enter')
		let shownIn = page
		const shown = async () => {
			const el = shownIn.getByTestId(`text-${id}`)
			return {
				text: await el.evaluate((n) => n.textContent),
				marked: await el.evaluate((n) => n.querySelector('strong, em, u, a, h1, ul') !== null),
			}
		}
		expect(await shown()).toEqual({ text: typed, marked: false })
		const saved = await saveFile(page)
		shownIn = await openFile(page, saved.bytes)
		expect(await shown()).toEqual({ text: typed, marked: false })
	})

	// The spec changed with `text-style`: the bar of a plain name now exists but holds only the
	// Font and the Text color sub-menus, with no bold, italic, heading, bullet, link or alignment.
	test('No formatting toolbar for a name', async ({ page }) => {
		const id = await makeAvatar(page)
		await openWithButton(page)
		const bar = page.getByTestId('text-toolbar')
		await expect(bar).toBeVisible()
		expect(
			await bar
				.locator('button')
				.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid'))),
		).toEqual(['text-font', 'text-color', 'text-size-minus', 'text-size-plus', 'text-size-auto'])
		await page.getByTestId('text-editor-input').focus()
		await page.keyboard.type('ab')
		await page.keyboard.press('ControlOrMeta+a')
		for (const shortcut of ['ControlOrMeta+b', 'ControlOrMeta+i', 'ControlOrMeta+u']) {
			await page.keyboard.press(shortcut)
		}
		await page.keyboard.press('Enter')
		const el = page.getByTestId(`text-${id}`)
		expect(await el.evaluate((n) => n.querySelector('strong, em, u') !== null)).toBe(false)
		expect((await readShape(page, id)).text).toBe('ab')
	})

	test('The name takes the font of the shape', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300, { text: 'Alice' }))
		await selectByClick(page, 'V')
		await page.getByTestId('text-font').click()
		await page.getByTestId('font-caveat').click()
		expect(firstFamily(await fontFamilyOf(page, 'V'))).toBe('Caveat')
	})

	test('The name takes the text color of the shape', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300, { text: 'Alice' }))
		await selectByClick(page, 'V')
		await page.getByTestId('text-color').click()
		await page.getByTestId('color-6c3faf').click()
		expect(await textColorOf(page, 'V')).toBe('rgb(108, 63, 175)')
	})

	test('Automatic keeps the name black', async ({ page }) => {
		await seedAvatars(page, { ...avatar('V', 600, 300, { text: 'Alice' }), textColor: '#6c3faf' })
		expect(await textColorOf(page, 'V')).toBe('rgb(108, 63, 175)')
		await selectByClick(page, 'V')
		await page.getByTestId('text-color').click()
		await page.getByTestId('color-automatic').click()
		expect(await textColorOf(page, 'V')).toBe('rgb(0, 0, 0)')
	})

	test('The clickable box follows the font', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300, { text: 'Alice' }))
		await selectByClick(page, 'V')
		await page.getByTestId('text-font').click()
		await page.getByTestId('font-caveat').click()
		await waitForExtent(page, 'V')
		await click(page, { x: 100, y: 100 })
		expect(await selectedIds(page)).toEqual([])
		await clickClient(page, await nameCenter(page, 'V'))
		expect(await selectedIds(page)).toEqual(['V'])
	})

	test('A long name in a wider font is still cut', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300, { text: 'W'.repeat(80) }))
		await selectByClick(page, 'V')
		await page.getByTestId('text-font').click()
		await page.getByTestId('font-caveat').click()
		const sizes = await page.getByTestId('text-V').evaluate((n) => ({
			client: n.clientWidth,
			scroll: n.scrollWidth,
			height: n.clientHeight,
		}))
		expect(sizes.client).toBe(96)
		expect(sizes.scroll).toBeGreaterThan(96)
		expect(sizes.height).toBeLessThan(20)
		expect(await readShape(page, 'V')).toMatchObject({ w: 40, h: 40 })
	})

	test('A long name is cut, not wrapped', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300, { text: 'W'.repeat(80) }))
		const el = page.getByTestId('text-V')
		const sizes = await el.evaluate((n) => ({
			client: n.clientWidth,
			scroll: n.scrollWidth,
			height: n.clientHeight,
		}))
		expect(sizes.client).toBe(96)
		expect(sizes.scroll).toBeGreaterThan(96)
		expect(sizes.height).toBeLessThan(20)
		const box = await letterBox(page, 'V')
		expect(box?.h).toBeLessThan(20)
		expect(await readShape(page, 'V')).toMatchObject({ w: 40, h: 40 })
	})

	test('The name moves with the avatar', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300, { text: 'Alice' }))
		await selectByClick(page, 'V')
		const centered = async () => {
			const disc = await screenBox(page, 'V')
			const box = await letterBox(page, 'V')
			if (!box) throw new Error('no name is drawn')
			return {
				dx: Math.abs(box.x + box.w / 2 - (disc.x + disc.w / 2)),
				below: box.y >= disc.y + disc.h,
			}
		}
		await press(page, { x: 620, y: 320 })
		await moveTo(page, { x: 720, y: 350 })
		expect(await centered()).toMatchObject({ below: true })
		expect((await centered()).dx).toBeLessThan(2)
		await release(page)
		expect((await centered()).dx).toBeLessThan(2)
		expect((await readShape(page, 'V')).x).toBeCloseTo(700, 0)
	})

	test('A drag from the name moves the avatar', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300, { text: 'Alice' }))
		await waitForExtent(page, 'V')
		const before = await nameCenter(page, 'V')
		await page.mouse.move(before.x, before.y)
		await page.mouse.down()
		await page.mouse.move(before.x + 60, before.y, { steps: 10 })
		await page.mouse.up()
		const moved = await readShape(page, 'V')
		expect(moved).toMatchObject({ x: 660, y: 300, w: 40, h: 40 })
		const after = await nameCenter(page, 'V')
		expect(Math.abs(after.x - before.x - 60)).toBeLessThan(2)
		expect(await selectedIds(page)).toEqual(['V'])
	})

	test('An emptied name is no longer clickable', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300, { text: 'Alice' }))
		await waitForExtent(page, 'V')
		const where = await nameCenter(page, 'V')
		await selectByClick(page, 'V')
		await rename(page, '')
		await click(page, { x: 100, y: 100 })
		await clickClient(page, where)
		expect(await selectedIds(page)).toEqual([])
	})

	test('The name box hugs the name', async ({ page }) => {
		// Since `text-box-autofit` the default name box is the tight box of the name: the letters,
		// one line high, centred under the disc and narrower than the 96-unit field.
		await seedAvatars(page, avatar('V', 600, 300, { text: 'Alice' }))
		await waitForExtent(page, 'V')
		await selectByClick(page, 'V')
		await clickClient(page, await nameCenter(page, 'V'))
		const read = await textBoxOf(page)
		if (!read.document) throw new Error('no name box is drawn')
		const letters = await lettersOf(page, 'V')
		if (!letters) throw new Error('no name is drawn')
		const shape = await readShape(page, 'V')
		expect(read.document.h).toBeCloseTo(10.4, 6)
		expect(read.document.w).toBeLessThan(96)
		expect(read.document.x + read.document.w / 2).toBeCloseTo(shape.x + shape.w / 2, 3)
		expect(read.document.x).toBeLessThanOrEqual(letters.x + 1)
		expect(read.document.x + read.document.w).toBeGreaterThanOrEqual(letters.x + letters.w - 1)
		expect(shape.textBox).toBeUndefined()
	})

	test('Leaving with the same name adds no step', async ({ page }) => {
		const id = await makeAvatar(page)
		await rename(page, 'Alice')
		const steps = (await readHistory(page)).undo
		await page.keyboard.press('Enter')
		await page.getByTestId('text-editor-input').waitFor()
		await pressEscape(page)
		expect((await readHistory(page)).undo).toBe(steps)
		await undo(page)
		expect((await readShape(page, id)).text).toBeUndefined()
	})
})

test.describe('Selecting one avatar shows its toolbar', () => {
	const toolbar = (page: Page) => page.getByTestId('avatar-toolbar')
	const BUTTONS = [
		'avatar-face',
		'avatar-role',
		'avatar-name',
		'avatar-delete',
		'text-font',
		'text-color',
		// The text size control (change text-size).
		'text-size-minus',
		'text-size-plus',
		'text-size-auto',
		// The lock button ends every formatting bar (change lock-button-placement).
		'lock-button',
	]

	test('The toolbar appears on selection', async ({ page }) => {
		const id = await makeAvatar(page)
		await click(page, { x: 100, y: 100 })
		expect(await selectedIds(page)).toEqual([])
		await expect(toolbar(page)).toHaveCount(0)
		await selectByClick(page, id)
		await expect(toolbar(page)).toBeVisible()
		const ids = await toolbar(page)
			.locator('button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		expect(ids).toEqual(BUTTONS)
		const bar = await toolbar(page).boundingBox()
		const disc = await screenBox(page, id)
		if (!bar) throw new Error('the toolbar is not drawn')
		expect(bar.y + bar.height).toBeLessThanOrEqual(disc.y)
		expect(Math.abs(bar.x + bar.width / 2 - (disc.x + disc.w / 2))).toBeLessThan(3)
	})

	test('The face grid opens in a palette', async ({ page }) => {
		// Low enough that the grid (the tabs and the 13 rows of the People tab) has room above the
		// toolbar, as the scenario says.
		const id = await makeAvatar(page, { x: 640, y: 600 })
		const before = await toolbar(page).boundingBox()
		await page.getByTestId('avatar-face').click()
		const palette = page.getByTestId('avatar-face-palette')
		await expect(palette).toBeVisible()
		const bar = await toolbar(page).boundingBox()
		expect(bar).toEqual(before)
		const box = await palette.boundingBox()
		if (!box || !bar) throw new Error('the toolbar or the face palette is not drawn')
		expect(Math.abs(box.y + box.height - (bar.y - 8))).toBeLessThanOrEqual(1)
		expect(await selectedIds(page)).toEqual([id])
	})

	test('The toolbar holds the font and the text color', async ({ page }) => {
		await makeAvatar(page)
		await page.getByTestId('text-font').click()
		await expect(page.getByTestId('font-palette')).toBeVisible()
		await page.getByTestId('text-font').click()
		await expect(page.getByTestId('font-palette')).toHaveCount(0)
		await page.getByTestId('text-color').click()
		await expect(page.getByTestId('color-palette')).toBeVisible()
	})

	test('The toolbar goes under the avatar when there is no room', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 4))
		await selectByClick(page, 'V')
		const bar = await toolbar(page).boundingBox()
		const disc = await screenBox(page, 'V')
		const board = await page.getByTestId('board').boundingBox()
		if (!bar || !board) throw new Error('not drawn')
		expect(bar.y).toBeGreaterThanOrEqual(disc.y + disc.h)
		expect(bar.y).toBeGreaterThanOrEqual(board.y)
		expect(bar.y + bar.height).toBeLessThanOrEqual(board.y + board.height)
	})

	test('The toolbar has no visible text', async ({ page }) => {
		await makeAvatar(page)
		const buttons = toolbar(page).locator('button')
		// Face, Role, Name, Delete, font, text color, then minus, plus and Auto (change text-size),
		// then Lock (change lock-button-placement).
		await expect(buttons).toHaveCount(10)
		const named = await buttons.evaluateAll((nodes) =>
			nodes.map((n) => [n.getAttribute('aria-label'), n.textContent?.trim()]),
		)
		for (const [label, text] of named) {
			expect(label).toBeTruthy()
			expect(text).toBe('')
		}
	})

	test('The toolbar is not shown for another kind', async ({ page }) => {
		await make(page, 'crewBar', HERE)
		await expect(toolbar(page)).toHaveCount(0)
	})

	test('The toolbar is not shown for two shapes', async ({ page }) => {
		await seed(page, {
			shapes: [avatar('V', 600, 300), { id: 'C', kind: 'crewBar', x: 200, y: 200, w: 200, h: 44 }],
			settings: SETTINGS,
		})
		await click(page, { x: 620, y: 320 })
		await click(page, { x: 300, y: 222 }, { shift: true })
		expect((await selectedIds(page)).sort()).toEqual(['C', 'V'])
		await expect(toolbar(page)).toHaveCount(0)
	})

	test('The toolbar hides while the avatar is dragged', async ({ page }) => {
		const id = await makeAvatar(page)
		await expect(toolbar(page)).toBeVisible()
		await press(page, HERE)
		await moveTo(page, { x: HERE.x + 120, y: HERE.y + 20 })
		await expect(toolbar(page)).toHaveCount(0)
		await release(page)
		await expect(toolbar(page)).toBeVisible()
		const bar = await toolbar(page).boundingBox()
		const disc = await screenBox(page, id)
		if (!bar) throw new Error('the toolbar is not drawn')
		expect(bar.y + bar.height).toBeLessThanOrEqual(disc.y)
	})

	test('The toolbar follows the camera', async ({ page }) => {
		const id = await makeAvatar(page)
		const before = await toolbar(page).boundingBox()
		await wheel(page, HERE, { x: 80, y: 40 })
		await expect.poll(async () => (await toolbar(page).boundingBox())?.x).not.toBe(before?.x)
		const bar = await toolbar(page).boundingBox()
		const disc = await screenBox(page, id)
		if (!bar) throw new Error('the toolbar is not drawn')
		expect(bar.y + bar.height).toBeLessThanOrEqual(disc.y)
		expect(Math.abs(bar.x + bar.width / 2 - (disc.x + disc.w / 2))).toBeLessThan(3)
	})

	test('A press on the toolbar keeps the selection', async ({ page }) => {
		const id = await makeAvatar(page)
		await page.getByTestId('avatar-role').click()
		expect(await selectedIds(page)).toEqual([id])
		await expect(toolbar(page)).toBeVisible()
	})

	test('The toolbar works with the keyboard', async ({ page }) => {
		const id = await makeAvatar(page)
		for (let i = 0; i < 8; i++) {
			const focused = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'))
			if (focused === 'avatar-role') break
			await page.keyboard.press('Tab')
		}
		await expect(page.getByTestId('avatar-role')).toBeFocused()
		await page.keyboard.press('Enter')
		expect((await readShape(page, id)).avatar?.lead).toBe(true)
	})
})

test.describe('The face is chosen in a grid with a People tab and an AI tab', () => {
	const grid = (page: Page) => page.getByTestId('avatar-face-palette')
	const faceButtons = (page: Page) => page.locator('button[data-testid^="avatar-face-"]')
	const peopleTab = (page: Page) => page.getByTestId('avatar-tab-people')
	const aiTab = (page: Page) => page.getByTestId('avatar-tab-ai')
	const ROBOTS = Array.from({ length: 12 }, (_, i) => `robot-${String(i + 1).padStart(2, '0')}`)
	const faceIds = (page: Page) =>
		faceButtons(page).evaluateAll((nodes) =>
			nodes.map((n) => (n.getAttribute('data-testid') ?? '').replace('avatar-face-', '')),
		)

	test('The grid lists every smiley', async ({ page }) => {
		await makeAvatar(page)
		await page.getByTestId('avatar-face').click()
		await expect(grid(page)).toBeVisible()
		await expect(peopleTab(page)).toHaveAttribute('aria-selected', 'true')
		await expect(aiTab(page)).toHaveAttribute('aria-selected', 'false')
		await expect(faceButtons(page)).toHaveCount(124)
		expect(await faceIds(page)).not.toContain('robot')
		const labels = await faceButtons(page).evaluateAll((nodes) =>
			nodes.map((n) => n.getAttribute('aria-label')),
		)
		expect(labels.every((l) => (l ?? '').trim() !== '')).toBe(true)
	})

	test('The AI tab lists the robots', async ({ page }) => {
		await makeAvatar(page)
		await page.getByTestId('avatar-face').click()
		await aiTab(page).click()
		await expect(aiTab(page)).toHaveAttribute('aria-selected', 'true')
		await expect(peopleTab(page)).toHaveAttribute('aria-selected', 'false')
		await expect(faceButtons(page)).toHaveCount(13)
		expect((await faceIds(page)).sort()).toEqual([...ROBOTS, 'robot'].sort())
		const labels = await faceButtons(page).evaluateAll((nodes) =>
			nodes.map((n) => n.getAttribute('aria-label')),
		)
		expect(labels.every((l) => (l ?? '').trim() !== '')).toBe(true)
	})

	test('The grid opens on the tab of the current face', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300, { face: 'robot-05' }))
		await selectByClick(page, 'V')
		await page.getByTestId('avatar-face').click()
		await expect(aiTab(page)).toHaveAttribute('aria-selected', 'true')
		const pressed = await grid(page)
			.locator('button[aria-pressed="true"]')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		expect(pressed).toEqual(['avatar-face-robot-05'])
	})

	test('A robot is chosen on a smiley avatar', async ({ page }) => {
		const id = await makeAvatar(page)
		await page.getByTestId('avatar-role').click()
		await page.getByTestId('avatar-face').click()
		await aiTab(page).click()
		await page.getByTestId('avatar-face-robot-07').click()
		await expect(page.getByTestId(`shape-${id}`)).toHaveAttribute('data-face', 'robot-07')
		expect((await readShape(page, id)).avatar).toEqual({ face: 'robot-07', lead: true })
		await expect(grid(page)).toHaveCount(0)
		expect(await selectedIds(page)).toEqual([id])
	})

	test('A smiley is chosen on a robot avatar', async ({ page }) => {
		const id = await make(page, 'avatarRobot', HERE)
		await page.getByTestId('avatar-role').click()
		await page.getByTestId('avatar-face').click()
		await peopleTab(page).click()
		await page.getByTestId('avatar-face-alien').click()
		await expect(page.getByTestId(`shape-${id}`)).toHaveAttribute('data-face', 'alien')
		expect((await readShape(page, id)).avatar).toEqual({ face: 'alien', lead: true })
		await expect(grid(page)).toHaveCount(0)
	})

	test('Changing the tab changes nothing', async ({ page }) => {
		const id = await makeAvatar(page)
		const steps = (await readHistory(page)).undo
		await page.getByTestId('avatar-face').click()
		await aiTab(page).click()
		await peopleTab(page).click()
		expect((await readShape(page, id)).avatar?.face).toBe('grinning-face')
		expect((await readHistory(page)).undo).toBe(steps)
		await pressEscape(page)
		await expect(grid(page)).toHaveCount(0)
		expect((await readShape(page, id)).avatar?.face).toBe('grinning-face')
		await undo(page)
		expect((await readShapes(page)).find((s) => s.id === id)).toBeUndefined()
	})

	test('The palette keeps its width on both tabs', async ({ page }) => {
		await makeAvatar(page)
		await page.getByTestId('avatar-face').click()
		const width = async () => (await grid(page).boundingBox())?.width
		const people = await width()
		await aiTab(page).click()
		expect(await width()).toBe(people)
	})

	test('Choosing a face changes the avatar', async ({ page }) => {
		const id = await makeAvatar(page)
		await page.getByTestId('avatar-face').click()
		await page.getByTestId('avatar-face-alien').click()
		await expect(page.getByTestId(`shape-${id}`)).toHaveAttribute('data-face', 'alien')
		expect((await readShape(page, id)).avatar?.face).toBe('alien')
		await expect(grid(page)).toHaveCount(0)
		expect(await selectedIds(page)).toEqual([id])
	})

	test('The current face is marked', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300, { face: 'alien' }))
		await selectByClick(page, 'V')
		await page.getByTestId('avatar-face').click()
		const pressed = await grid(page)
			.locator('button[aria-pressed="true"]')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-testid')))
		expect(pressed).toEqual(['avatar-face-alien'])
	})

	test('The Face button shows the current face', async ({ page }) => {
		await makeAvatar(page)
		const button = page.getByTestId('avatar-face')
		await expect(button.locator('[data-glyph="grinning-face"]')).toHaveCount(1)
		await button.click()
		await page.getByTestId('avatar-face-alien').click()
		await expect(button.locator('[data-glyph="alien"]')).toHaveCount(1)
		await button.click()
		await aiTab(page).click()
		await page.getByTestId('avatar-face-robot-03').click()
		await expect(button.locator('[data-glyph="robot-03"]')).toHaveCount(1)
	})

	test('Choosing the same face adds no step', async ({ page }) => {
		const id = await makeAvatar(page)
		await page.getByTestId('avatar-face').click()
		await page.getByTestId('avatar-face-alien').click()
		const steps = (await readHistory(page)).undo
		await page.getByTestId('avatar-face').click()
		await page.getByTestId('avatar-face-alien').click()
		await expect(grid(page)).toHaveCount(0)
		expect((await readHistory(page)).undo).toBe(steps)
		await undo(page)
		expect((await readShape(page, id)).avatar?.face).toBe('grinning-face')
	})

	test('Escape closes the grid only', async ({ page }) => {
		const id = await makeAvatar(page)
		await page.getByTestId('avatar-face').click()
		await expect(grid(page)).toBeVisible()
		await pressEscape(page)
		await expect(grid(page)).toHaveCount(0)
		expect((await readShape(page, id)).avatar?.face).toBe('grinning-face')
		expect(await selectedIds(page)).toEqual([id])
	})

	test('A press outside closes the grid', async ({ page }) => {
		const id = await makeAvatar(page)
		await page.getByTestId('avatar-face').click()
		await click(page, { x: 100, y: 100 })
		await expect(grid(page)).toHaveCount(0)
		expect((await readShape(page, id)).avatar?.face).toBe('grinning-face')
		expect(await selectedIds(page)).toEqual([])
	})

	test('A face is chosen with the keyboard', async ({ page }) => {
		const id = await makeAvatar(page)
		await page.getByTestId('avatar-face').click()
		for (let i = 0; i < 140; i++) {
			const focused = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'))
			if (focused === 'avatar-face-alien') break
			await page.keyboard.press('Tab')
		}
		await expect(page.getByTestId('avatar-face-alien')).toBeFocused()
		await page.keyboard.press('Enter')
		expect((await readShape(page, id)).avatar?.face).toBe('alien')
		await expect(grid(page)).toHaveCount(0)
	})

	test('A robot is chosen with the keyboard', async ({ page }) => {
		const id = await makeAvatar(page)
		await page.getByTestId('avatar-face').click()
		const tabUntil = async (testId: string) => {
			for (let i = 0; i < 140; i++) {
				const focused = await page.evaluate(() =>
					document.activeElement?.getAttribute('data-testid'),
				)
				if (focused === testId) return
				await page.keyboard.press('Tab')
			}
		}
		await tabUntil('avatar-tab-ai')
		await expect(aiTab(page)).toBeFocused()
		await page.keyboard.press('Enter')
		await expect(aiTab(page)).toHaveAttribute('aria-selected', 'true')
		await tabUntil('avatar-face-robot-02')
		await expect(page.getByTestId('avatar-face-robot-02')).toBeFocused()
		await page.keyboard.press('Enter')
		expect((await readShape(page, id)).avatar?.face).toBe('robot-02')
		await expect(grid(page)).toHaveCount(0)
	})

	test('The grid scrolls in a short window', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 400 })
		await makeAvatar(page, { x: 640, y: 200 })
		await page.getByTestId('avatar-face').click()
		const scroller = grid(page)
		expect(await scroller.evaluate((n) => n.scrollHeight > n.clientHeight)).toBe(true)
		const last = page.locator('button[data-testid^="avatar-face-"]').last()
		await last.scrollIntoViewIfNeeded()
		const box = await last.boundingBox()
		const board = await page.getByTestId('board').boundingBox()
		const frame = await scroller.boundingBox()
		if (!box || !board || !frame) throw new Error('not drawn')
		expect(frame.y).toBeGreaterThanOrEqual(board.y)
		expect(frame.y + frame.height).toBeLessThanOrEqual(board.y + board.height)
		expect(box.y + box.height).toBeLessThanOrEqual(frame.y + frame.height)
	})
})

test.describe('The role is Member or Lead', () => {
	test('The Role button makes a Lead', async ({ page }) => {
		const id = await makeAvatar(page)
		const role = page.getByTestId('avatar-role')
		await expect(role).toHaveAttribute('aria-pressed', 'false')
		await role.click()
		expect(await drawn(page, id)).toEqual({ face: 'grinning-face', role: 'lead' })
		await expect(part(page, id, 'disc')).toHaveAttribute('fill', '#d8d8d8')
		await expect(part(page, id, 'ring')).toHaveCount(2)
		await expect(role).toHaveAttribute('aria-pressed', 'true')
	})

	test('The Role button gives back a Member', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300, { lead: true }))
		await selectByClick(page, 'V')
		const role = page.getByTestId('avatar-role')
		await expect(role).toHaveAttribute('aria-pressed', 'true')
		await role.click()
		expect(await drawn(page, 'V')).toEqual({ face: 'grinning-face', role: 'member' })
		await expect(part(page, 'V', 'disc')).toHaveAttribute('fill', '#ffffff')
		await expect(role).toHaveAttribute('aria-pressed', 'false')
		expect((await readShape(page, 'V')).avatar?.lead).toBeUndefined()
	})

	test('Several Leads are allowed', async ({ page }) => {
		await make(page, 'baseStronglyAligned', HERE)
		const a = await makeAvatar(page, { x: HERE.x - 40, y: HERE.y })
		await page.getByTestId('avatar-role').click()
		const b = await makeAvatar(page, { x: HERE.x + 40, y: HERE.y })
		await page.getByTestId('avatar-role').click()
		expect((await drawn(page, a)).role).toBe('lead')
		expect((await drawn(page, b)).role).toBe('lead')
		await expect(page.getByRole('alert')).toHaveCount(0)
	})
})

test.describe('An avatar can be deleted from its toolbar', () => {
	test('The Delete button removes the avatar', async ({ page }) => {
		const id = await makeAvatar(page)
		await page.getByTestId('avatar-delete').click()
		expect((await readShapes(page)).find((s) => s.id === id)).toBeUndefined()
		await expect(page.getByTestId(`shape-${id}`)).toHaveCount(0)
		expect(await selectedIds(page)).toEqual([])
		await expect(page.getByTestId('avatar-toolbar')).toHaveCount(0)
	})

	test('Deleting an avatar leaves its Base alone', async ({ page }) => {
		const baseId = await make(page, 'baseStronglyAligned', HERE)
		const crewId = await make(page, 'crewBar', { x: HERE.x, y: HERE.y + 100 })
		await makeAvatar(page, { x: HERE.x, y: HERE.y - 60 })
		await page.getByTestId('avatar-delete').click()
		const ids = (await readShapes(page)).map((s) => s.id)
		expect(ids).toEqual([baseId, crewId])
	})

	test('The Delete key does the same', async ({ page }) => {
		const id = await makeAvatar(page)
		await page.keyboard.press('Delete')
		expect((await readShapes(page)).find((s) => s.id === id)).toBeUndefined()
		await expect(page.getByTestId(`shape-${id}`)).toHaveCount(0)
		expect(await selectedIds(page)).toEqual([])
		await expect(page.getByTestId('avatar-toolbar')).toHaveCount(0)
	})
})

test.describe('Avatar gestures are undo steps', () => {
	test('Undo removes a created avatar', async ({ page }) => {
		const id = await makeAvatar(page)
		await undo(page)
		expect((await readShapes(page)).find((s) => s.id === id)).toBeUndefined()
		await expect(page.getByTestId(`shape-${id}`)).toHaveCount(0)
	})

	test('Undo gives back the previous face', async ({ page }) => {
		const id = await makeAvatar(page)
		await page.getByTestId('avatar-face').click()
		await page.getByTestId('avatar-face-alien').click()
		await undo(page)
		expect((await readShape(page, id)).avatar?.face).toBe('grinning-face')
		await expect(page.getByTestId(`shape-${id}`)).toHaveAttribute('data-face', 'grinning-face')
	})

	test('Redo gives back the new face', async ({ page }) => {
		const id = await makeAvatar(page)
		await page.getByTestId('avatar-face').click()
		await page.getByTestId('avatar-face-alien').click()
		await undo(page)
		await redo(page)
		expect((await readShape(page, id)).avatar?.face).toBe('alien')
		await expect(page.getByTestId(`shape-${id}`)).toHaveAttribute('data-face', 'alien')
	})

	test('Choosing a robot is one undo step and one redo step', async ({ page }) => {
		const id = await makeAvatar(page)
		const steps = (await readHistory(page)).undo
		await page.getByTestId('avatar-face').click()
		await page.getByTestId('avatar-tab-ai').click()
		await page.getByTestId('avatar-face-robot-07').click()
		expect((await readHistory(page)).undo).toBe(steps + 1)
		expect((await readShape(page, id)).avatar?.face).toBe('robot-07')
		await undo(page)
		expect((await readShape(page, id)).avatar?.face).toBe('grinning-face')
		await expect(page.getByTestId(`shape-${id}`)).toHaveAttribute('data-face', 'grinning-face')
		await redo(page)
		expect((await readShape(page, id)).avatar?.face).toBe('robot-07')
		await expect(page.getByTestId(`shape-${id}`)).toHaveAttribute('data-face', 'robot-07')
	})

	test('Creating a robot avatar is one undo step', async ({ page }) => {
		const id = await make(page, 'avatarRobot', HERE)
		expect((await readHistory(page)).undo).toBe(1)
		await undo(page)
		expect((await readShapes(page)).find((s) => s.id === id)).toBeUndefined()
		await redo(page)
		expect((await readShape(page, id)).avatar?.face).toBe('robot-01')
	})

	test('Undo gives back the previous role', async ({ page }) => {
		const id = await makeAvatar(page)
		await page.getByTestId('avatar-role').click()
		expect((await drawn(page, id)).role).toBe('lead')
		await undo(page)
		expect((await drawn(page, id)).role).toBe('member')
		await expect(part(page, id, 'ring')).toHaveCount(0)
	})

	test('Undo removes a written name', async ({ page }) => {
		const id = await makeAvatar(page)
		await rename(page, 'Alice')
		await undo(page)
		expect((await readShape(page, id)).text).toBeUndefined()
		await expect(page.getByTestId(`text-${id}`)).toHaveCount(0)
	})

	test('Redo gives back the name', async ({ page }) => {
		const id = await makeAvatar(page)
		await rename(page, 'Alice')
		await undo(page)
		await redo(page)
		expect((await readShape(page, id)).text).toBe('Alice')
		await expect(page.getByTestId(`text-${id}`)).toHaveText('Alice')
	})

	test('Undo of an emptied name gives back the name', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300, { text: 'Alice' }))
		await selectByClick(page, 'V')
		await rename(page, '')
		await expect(page.getByTestId('text-V')).toHaveCount(0)
		await undo(page)
		await expect(page.getByTestId('text-V')).toHaveText('Alice')
		expect((await readShape(page, 'V')).text).toBe('Alice')
	})

	test('Undo gives back a deleted avatar', async ({ page }) => {
		const baseId = await make(page, 'baseStronglyAligned', HERE)
		const id = await makeAvatar(page, { x: HERE.x, y: HERE.y - 60 })
		await page.getByTestId('avatar-face').click()
		await page.getByTestId('avatar-face-alien').click()
		await page.getByTestId('avatar-role').click()
		await rename(page, 'Alice')
		const before = await readShape(page, id)
		const order = (await readShapes(page)).map((s) => s.id)
		await page.getByTestId('avatar-delete').click()
		expect((await readShapes(page)).map((s) => s.id)).toEqual([baseId])
		await undo(page)
		expect(await readShape(page, id)).toEqual(before)
		expect((await readShapes(page)).map((s) => s.id)).toEqual(order)
	})

	test('One gesture is one step', async ({ page }) => {
		const id = await makeAvatar(page)
		await page.getByTestId('avatar-face').click()
		await page.getByTestId('avatar-face-alien').click()
		await page.getByTestId('avatar-role').click()
		await rename(page, 'Alice')
		await undo(page)
		expect((await readShape(page, id)).text).toBeUndefined()
		expect((await readShape(page, id)).avatar).toEqual({ face: 'alien', lead: true })
		await undo(page)
		expect((await readShape(page, id)).avatar).toEqual({ face: 'alien' })
		await undo(page)
		expect((await readShape(page, id)).avatar).toEqual({ face: 'grinning-face' })
	})

	test('The grid and the toolbar are not undo steps', async ({ page }) => {
		const id = await makeAvatar(page)
		await click(page, { x: 100, y: 100 })
		await selectByClick(page, id)
		await page.getByTestId('avatar-face').click()
		await pressEscape(page)
		await undo(page)
		expect((await readShapes(page)).find((s) => s.id === id)).toBeUndefined()
	})
})

test.describe('The avatar controls and the face names are translated', () => {
	async function openIn(browser: Browser, locale: 'fr-FR' | 'en-US'): Promise<Page> {
		const context = await browser.newContext({ locale })
		const page = await context.newPage()
		await openEditorFor(page, locale)
		return page
	}

	const labels = (page: Page) =>
		page
			.getByTestId('avatar-toolbar')
			.locator('> div button')
			.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label')))

	test('The toolbar follows the language', async ({ browser }) => {
		const page = await openIn(browser, 'fr-FR')
		await makeAvatar(page)
		expect(await labels(page)).toEqual([
			'Visage',
			'Lead',
			'Nom',
			'Supprimer',
			'Police',
			'Couleur du texte',
			'Réduire la taille du texte',
			'Augmenter la taille du texte',
			'Taille automatique',
			'Verrouiller',
		])
		await chooseLanguage(page, 'en')
		expect(await labels(page)).toEqual([
			'Face',
			'Lead',
			'Name',
			'Delete',
			'Font',
			'Text color',
			'Decrease text size',
			'Increase text size',
			'Automatic size',
			'Lock',
		])
		expect(await selectedIds(page)).toHaveLength(1)
		await page.context().close()
	})

	test('The face names follow the language', async ({ browser }) => {
		const page = await openIn(browser, 'en-US')
		await makeAvatar(page)
		await page.getByTestId('avatar-face').click()
		const alien = page.getByTestId('avatar-face-alien')
		await expect(alien).toHaveAttribute('aria-label', 'Alien')
		await expect(page.getByTestId('avatar-face-grinning-face')).toHaveAttribute(
			'aria-label',
			'Grinning face',
		)
		await chooseLanguage(page, 'fr')
		// The Properties dialog took the focus and closed the palette: open it again.
		await page.getByTestId('avatar-face').click()
		await expect(page.getByTestId('avatar-face-palette')).toBeVisible()
		await expect(alien).toHaveAttribute('aria-label', 'Extraterrestre')
		await expect(page.getByTestId('avatar-face-grinning-face')).toHaveAttribute(
			'aria-label',
			'Visage souriant',
		)
		expect(await selectedIds(page)).toHaveLength(1)
		await page.context().close()
	})

	test('Every face has a name in both languages', async ({ browser }) => {
		for (const locale of ['fr-FR', 'en-US'] as const) {
			const page = await openIn(browser, locale)
			await makeAvatar(page)
			await page.getByTestId('avatar-face').click()
			const read = () =>
				page
					.locator('button[data-testid^="avatar-face-"]')
					.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label') ?? ''))
			const people = await read()
			await page.getByTestId('avatar-tab-ai').click()
			const ai = await read()
			expect(people).toHaveLength(124)
			expect(ai).toHaveLength(13)
			const names = [...people, ...ai]
			expect(names.every((n) => n.trim() !== '')).toBe(true)
			expect(new Set(names).size).toBe(137)
			await page.context().close()
		}
	})

	test('The tabs follow the language', async ({ browser }) => {
		const page = await openIn(browser, 'en-US')
		await makeAvatar(page)
		await page.getByTestId('avatar-face').click()
		await expect(page.getByTestId('avatar-tab-people')).toHaveText('People')
		await expect(page.getByTestId('avatar-tab-ai')).toHaveText('AI')
		await page.getByTestId('avatar-tab-ai').click()
		await chooseLanguage(page, 'fr')
		await page.getByTestId('avatar-face').click()
		await expect(page.getByTestId('avatar-face-palette')).toBeVisible()
		await page.getByTestId('avatar-tab-ai').click()
		await expect(page.getByTestId('avatar-tab-people')).toHaveText('Humain')
		await expect(page.getByTestId('avatar-tab-ai')).toHaveText('IA')
		await expect(page.getByTestId('avatar-tab-ai')).toHaveAttribute('aria-selected', 'true')
		await page.context().close()
	})

	test('The robot faces follow the language', async ({ browser }) => {
		const page = await openIn(browser, 'en-US')
		await makeAvatar(page)
		await page.getByTestId('avatar-face').click()
		await page.getByTestId('avatar-tab-ai').click()
		await expect(page.getByTestId('avatar-face-robot-01')).toHaveAttribute(
			'aria-label',
			'Antenna robot',
		)
		await chooseLanguage(page, 'fr')
		await page.getByTestId('avatar-face').click()
		await expect(page.getByTestId('avatar-face-palette')).toBeVisible()
		await page.getByTestId('avatar-tab-ai').click()
		await expect(page.getByTestId('avatar-face-robot-01')).toHaveAttribute(
			'aria-label',
			'Robot à antenne',
		)
		await expect(page.locator('button[data-testid^="avatar-face-"]')).toHaveCount(13)
		await page.context().close()
	})

	test('The stored face does not depend on the language', async ({ browser }) => {
		const stored: (string | undefined)[] = []
		for (const locale of ['fr-FR', 'en-US'] as const) {
			const page = await openIn(browser, locale)
			const id = await makeAvatar(page)
			await page.getByTestId('avatar-face').click()
			await page.getByTestId('avatar-face-alien').click()
			const saved = await saveFile(page)
			stored.push(readTtufx(saved.bytes).document.shapes.find((s) => s.id === id)?.avatar?.face)
			await page.context().close()
		}
		expect(stored).toEqual(['alien', 'alien'])
	})

	test('A written name is not translated', async ({ browser }) => {
		const page = await openIn(browser, 'fr-FR')
		await seedAvatars(page, avatar('V', 600, 300, { text: 'Alice' }))
		await chooseLanguage(page, 'en')
		expect((await readShape(page, 'V')).text).toBe('Alice')
		await expect(page.getByTestId('text-V')).toHaveText('Alice')
		await page.context().close()
	})
})

test.describe('The face and the role of an avatar travel in the file', () => {
	test('A face and a role survive a save and an open', async ({ page }) => {
		const id = await makeAvatar(page)
		await page.getByTestId('avatar-face').click()
		await page.getByTestId('avatar-face-alien').click()
		await page.getByTestId('avatar-role').click()
		await rename(page, 'Alice')
		const saved = await saveFile(page)
		const opened = await openFile(page, saved.bytes)
		expect((await readShape(opened, id)).avatar).toEqual({ face: 'alien', lead: true })
		expect(await drawn(opened, id)).toEqual({ face: 'alien', role: 'lead' })
		await expect(opened.getByTestId(`text-${id}`)).toHaveText('Alice')
	})

	test('A robot face survives a save and an open', async ({ page }) => {
		const id = await makeAvatar(page)
		await page.getByTestId('avatar-face').click()
		await page.getByTestId('avatar-tab-ai').click()
		await page.getByTestId('avatar-face-robot-09').click()
		const saved = await saveFile(page)
		expect(readTtufx(saved.bytes).document.shapes.find((s) => s.id === id)?.avatar).toEqual({
			face: 'robot-09',
		})
		const opened = await openFile(page, saved.bytes)
		expect((await readShape(opened, id)).avatar).toEqual({ face: 'robot-09' })
		expect(await drawn(opened, id)).toEqual({ face: 'robot-09', role: 'member' })
		await selectByClick(opened, id)
		await opened.getByTestId('avatar-face').click()
		await expect(opened.getByTestId('avatar-tab-ai')).toHaveAttribute('aria-selected', 'true')
	})

	test('A Member writes no role', async ({ page }) => {
		await makeAvatar(page)
		const [saved] = readTtufx((await saveFile(page)).bytes).document.shapes
		expect(saved?.avatar).toEqual({ face: 'grinning-face' })
		expect(saved?.avatar).not.toHaveProperty('lead')
	})

	test('An avatar with no name has no text', async ({ page }) => {
		await makeAvatar(page)
		const [saved] = readTtufx((await saveFile(page)).bytes).document.shapes
		expect(saved).toMatchObject({ x: 630, y: 350, w: 20, h: 20 })
		expect(saved?.avatar).toEqual({ face: 'grinning-face' })
		expect(saved).not.toHaveProperty('text')
	})

	test('No image is written for a face', async ({ page }) => {
		await makeAvatar(page)
		const content = readTtufx((await saveFile(page)).bytes)
		expect(content.names.filter((n) => /\.(svg|png|jpg|jpeg|webp)$/i.test(n))).toEqual([])
		expect(Object.keys(content.assets)).toEqual([])
		expect(JSON.stringify(content.document)).not.toMatch(/<svg|<path|data:image/)
	})

	test('A document without avatars is unchanged', async ({ page }) => {
		await seed(page, {
			shapes: [
				{ id: 'A', kind: 'base', x: 100, y: 100, w: 416, h: 400 },
				{ id: 'M', kind: 'crewBar', parent: 'A', x: 150, y: 150, w: 200, h: 44 },
			],
			settings: SETTINGS,
		})
		const { shapes } = readTtufx((await saveFile(page)).bytes).document
		expect(shapes).toHaveLength(2)
		for (const shape of shapes) expect(shape).not.toHaveProperty('avatar')
	})

	test('Saving an avatar is repeatable', async ({ page }) => {
		await page.clock.setFixedTime(new Date('2026-03-01T10:00:00Z'))
		await openEditor(page)
		await makeAvatar(page)
		await page.getByTestId('avatar-role').click()
		await rename(page, 'Alice')
		const first = await saveFile(page)
		const second = await saveFile(page)
		expect(Buffer.from(second.bytes).equals(Buffer.from(first.bytes))).toBe(true)
	})
})

test.describe('An avatar has an optional name under its disc', () => {
	test('A long name at an imposed size is drawn whole beyond its field', async ({ page }) => {
		await seed(page, {
			shapes: [
				{
					id: 'V',
					kind: 'avatar',
					x: 400,
					y: 300,
					w: 20,
					h: 20,
					text: 'Alexandra Martin de la Fontaine',
					avatar: { face: 'grinning-face' },
					fontSize: 12,
				},
			],
		})
		expect(await fontSizeOf(page, 'V')).toBe(12)
		expect(await textClipped(page, 'V')).toBe(false)
		// The field of a name is 96 wide, centred under the disc.
		const field = await screenBoxOf(page, { x: 362, y: 324, w: 96, h: 10.4 })
		const letters = await letterBox(page, 'V')
		if (!letters) throw new Error('no letters')
		expect(letters.w).toBeGreaterThan(field.w)
		expect(letters.x).toBeLessThan(field.x)
		expect(letters.x + letters.w).toBeGreaterThan(field.x + field.w)
	})
})

test.describe('Selecting one avatar shows its toolbar', () => {
	test('The toolbar holds the text size control', async ({ page }) => {
		await seedAvatars(page, avatar('V', 400, 300, { text: 'Alice' }))
		await selectByClick(page, 'V')
		const bar = page.getByTestId('avatar-toolbar')
		await expect(bar.getByTestId('text-size')).toBeVisible()
		const order = await bar.evaluate((el) =>
			Array.from(el.querySelectorAll('[data-testid="text-color"], [data-testid="text-size"]')).map(
				(n) => n.getAttribute('data-testid'),
			),
		)
		expect(order).toEqual(['text-color', 'text-size'])
		await expect(bar.getByTestId('text-size-input')).toHaveValue('')
		await expect(bar.getByTestId('text-size-input')).toHaveAttribute('placeholder', '8')
	})
})

test.describe('An avatar has an optional name under its disc', () => {
	test('An avatar name at 12 is drawn at 12 under the avatar', async ({ page }) => {
		await seedAvatars(page, avatar('V', 400, 300, { text: 'Alice' }))
		await selectByClick(page, 'V')
		const field = page.getByTestId('avatar-toolbar').getByTestId('text-size-input')
		await field.fill('12')
		await field.press('Enter')
		await expect.poll(() => fontSizeOf(page, 'V')).toBe(12)
		// The avatar keeps the size it was seeded with.
		const v = await readShape(page, 'V')
		const seeded = avatar('V', 400, 300, { text: 'Alice' })
		expect([v.fontSize, v.w, v.h]).toEqual([12, seeded.w, seeded.h])
		// One line, centred under the disc.
		const letters = await letterBox(page, 'V')
		const disc = await screenBox(page, 'V')
		if (!letters) throw new Error('no name drawn')
		expect(letters.h).toBeLessThan(12 * 1.3 * 1.5)
		expect(letters.y).toBeGreaterThanOrEqual(disc.y + disc.h)
		expect(Math.abs(letters.x + letters.w / 2 - (disc.x + disc.w / 2))).toBeLessThan(2)
		// A press on the name selects the avatar.
		await click(page, { x: 100, y: 100 })
		expect(await selectedIds(page)).toEqual([])
		await page.mouse.click(letters.x + letters.w / 2, letters.y + letters.h / 2)
		expect(await selectedIds(page)).toEqual(['V'])
	})
})

test.describe('The name of an avatar follows the avatar names size of the document', () => {
	test('Avatar names at 12 are drawn at 12', async ({ page }) => {
		await seedAvatars(page, avatar('V', 600, 300, { text: 'Alice' }))
		expect(await fontSizeOf(page, 'V')).toBe(8)
		await setTextSizes(page, { avatarName: 12 })
		await expect.poll(() => fontSizeOf(page, 'V')).toBe(12)
		const shape = await readShape(page, 'V')
		expect([shape.w, shape.h]).toEqual([40, 40])
		expect(shape.fontSize).toBeUndefined()
	})

	test('The open name is at the family size', async ({ page }) => {
		await seed(page, {
			shapes: [avatar('V', 600, 300, { text: 'Alice' })],
			settings: settingsWithSizes({ avatarName: 12 }),
		})
		await waitForExtent(page, 'V')
		const at = await nameCenter(page, 'V')
		await page.mouse.dblclick(at.x, at.y)
		await expect.poll(() => editingId(page)).toBe('V')
		expect(await editorText(page)).toBe('Alice')
		const size = await page
			.getByTestId('text-editor-input')
			.evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize))
		expect(size).toBe(12)
	})

	test('A long name at the family size is drawn whole', async ({ page }) => {
		await seed(page, {
			shapes: [avatar('V', 600, 300, { text: 'Alexandra Montgomery' })],
			settings: settingsWithSizes({ avatarName: 20 }),
		})
		expect(await fontSizeOf(page, 'V')).toBe(20)
		expect(await textClipped(page, 'V')).toBe(false)
		const disc = await screenBox(page, 'V')
		const box = await letterBox(page, 'V')
		if (!box) throw new Error('no name is drawn')
		const zoom = (await readCamera(page)).zoom
		// Wider than its field of 96, on one line, centred under the disc.
		expect(box.w).toBeGreaterThan(96 * zoom)
		expect(box.h).toBeLessThan(2 * 20 * zoom)
		expect(Math.abs(box.x + box.w / 2 - (disc.x + disc.w / 2))).toBeLessThan(2)
	})
})
