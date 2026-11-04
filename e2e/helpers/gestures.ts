import { expect, type Page } from '@playwright/test'
import {
	centerOf,
	isMac,
	type Pt,
	readShape,
	rotationHandle,
	selectedIds,
	toScreen,
	turnedCenterOf,
} from './editor'

/** Presses at a document point, moves to another in steps, and releases (unless asked not to). */
export async function drag(
	page: Page,
	from: Pt,
	to: Pt,
	opts: { steps?: number; release?: boolean } = {},
): Promise<void> {
	const a = await toScreen(page, from)
	const b = await toScreen(page, to)
	await page.mouse.move(a.x, a.y)
	await page.mouse.down()
	await page.mouse.move(b.x, b.y, { steps: opts.steps ?? 12 })
	if (opts.release !== false) await page.mouse.up()
}

/** Press at a document point and keep the button down. */
export async function press(page: Page, at: Pt): Promise<void> {
	const s = await toScreen(page, at)
	await page.mouse.move(s.x, s.y)
	await page.mouse.down()
}

/** Moves the pointer, button held, to a document point. */
export async function moveTo(page: Page, to: Pt, steps = 8): Promise<void> {
	const s = await toScreen(page, to)
	await page.mouse.move(s.x, s.y, { steps })
}

export async function release(page: Page): Promise<void> {
	await page.mouse.up()
}

/** Drags a shape from `grab` (document point, defaults to its center) by an offset. */
export async function dragShapeBy(
	page: Page,
	id: string,
	delta: Pt,
	grab?: Pt,
	opts: { steps?: number } = {},
): Promise<void> {
	const start = grab ?? (await centerOf(page, id))
	await drag(page, start, { x: start.x + delta.x, y: start.y + delta.y }, opts)
}

export async function click(page: Page, at: Pt, opts: { shift?: boolean } = {}): Promise<void> {
	const s = await toScreen(page, at)
	if (opts.shift) await page.keyboard.down('Shift')
	await page.mouse.click(s.x, s.y)
	if (opts.shift) await page.keyboard.up('Shift')
}

/** Wheel over a document point; with `ctrl` it zooms, otherwise it pans. */
export async function wheel(
	page: Page,
	at: Pt,
	delta: { x?: number; y?: number },
	opts: { ctrl?: boolean } = {},
): Promise<void> {
	const s = await toScreen(page, at)
	await page.mouse.move(s.x, s.y)
	if (opts.ctrl) await page.keyboard.down('Control')
	await page.mouse.wheel(delta.x ?? 0, delta.y ?? 0)
	if (opts.ctrl) await page.keyboard.up('Control')
}

export async function modifier(page: Page): Promise<'Meta' | 'Control'> {
	return (await isMac(page)) ? 'Meta' : 'Control'
}

/** Select all: Cmd+A on macOS, Ctrl+A elsewhere (`board-interaction`). */
export async function selectAllShortcut(page: Page): Promise<void> {
	await page.keyboard.press(`${await modifier(page)}+a`)
}

/** Undo: Cmd+Z on macOS, Ctrl+Z elsewhere. */
export async function undo(page: Page): Promise<void> {
	await page.keyboard.press(`${await modifier(page)}+z`)
}

/** Primary redo: Cmd+Shift+Z on macOS, Ctrl+Shift+Z elsewhere. */
export async function redo(page: Page): Promise<void> {
	await page.keyboard.press(`${await modifier(page)}+Shift+z`)
}

/** Alternative redo: Ctrl+Y, on every platform. */
export async function redoCtrlY(page: Page): Promise<void> {
	await page.keyboard.press('Control+y')
}

export async function pressEscape(page: Page): Promise<void> {
	await page.keyboard.press('Escape')
}

/** Chooses a kind in the palette, which arms the creation tool. */
export async function armTool(page: Page, kind: string): Promise<void> {
	await page.getByTestId(`palette-${kind}`).click()
}

/** The keys of the palette buttons that are pressed. */
export async function pressedTools(page: Page): Promise<string[]> {
	return page
		.getByTestId('palette')
		.locator('button[aria-pressed="true"]')
		.evaluateAll((nodes) =>
			nodes.map((n) => n.getAttribute('data-testid')?.replace('palette-', '') ?? ''),
		)
}

/** Arms a tool and clicks a document point. */
export async function createShape(page: Page, kind: string, at: Pt): Promise<void> {
	await armTool(page, kind)
	await click(page, at)
}

/** Creates a shape of a kind at a document point with the palette, and returns its id. */
export async function make(page: Page, kind: string, at: Pt): Promise<string> {
	await createShape(page, kind, at)
	const id = (await selectedIds(page))[0]
	if (!id) throw new Error(`no ${kind} was created`)
	return id
}

/** The kind each Base tile creates: the palette offers one Base tile (spec `icon-toolbar`). */
export const BASE_TILE_KIND = 'baseStronglyAligned'
/** The kind each Turf tile creates: the palette offers one Turf tile (spec `unfix-shapes`). */
export const TURF_TILE_KIND = 'turfTeamOfTeams'

/**
 * Creates a Base of `kind` the way the user does now: one Base tile, which creates a Strongly
 * Aligned Base, then the type button of the Base toolbar when another type is wanted. A hidden
 * Base kind has no tile any more, so this is the only gesture that reaches it.
 */
export async function makeBase(page: Page, kind: string, at: Pt): Promise<string> {
	const id = await make(page, BASE_TILE_KIND, at)
	if (kind !== BASE_TILE_KIND) {
		await page.getByTestId(`base-kind-${kind}`).click()
	}
	const made = await readShape(page, id)
	if (made.kind !== kind) throw new Error(`no ${kind} was created, but a ${made.kind}`)
	return id
}

/**
 * Creates a Turf of `kind` the way the user does now: one Turf tile, which creates a Team of Teams
 * Turf, then the type button of the Turf toolbar when another type is wanted. The old `turf` kind
 * has no tile and no type button: a test that needs it seeds the document (spec `document-file`).
 */
export async function makeTurf(page: Page, kind: string, at: Pt): Promise<string> {
	const id = await make(page, TURF_TILE_KIND, at)
	if (kind !== TURF_TILE_KIND) {
		await page.getByTestId(`turf-kind-${kind}`).click()
	}
	const made = await readShape(page, id)
	if (made.kind !== kind) throw new Error(`no ${kind} was created, but a ${made.kind}`)
	return id
}

/** The kind the Annotations tile creates: only the Maintenance star has a tile (spec `investment-stars`). */
export const STAR_TILE_KIND = 'starMaintenance'

/**
 * Creates a star of `kind` the way the user does: the Annotations tile, which creates a
 * Maintenance star centred on the click, then the type button of the star toolbar when another
 * kind is wanted. The three other kinds have no tile, so this is the only gesture that reaches them.
 */
export async function makeStar(page: Page, kind: string, at: Pt): Promise<string> {
	const id = await make(page, STAR_TILE_KIND, at)
	if (kind !== STAR_TILE_KIND) {
		await page.getByTestId(`star-type-${kind}`).click()
	}
	const made = await readShape(page, id)
	if (made.kind !== kind) throw new Error(`no ${kind} was created, but a ${made.kind}`)
	return id
}

/** The star toolbar, shown above the only selected star. */
export function starToolbar(page: Page) {
	return page.getByTestId('star-toolbar')
}

/** The kind the Steady Team tile creates: only the Steady Team has a tile (spec `teaming-options`). */
export const TEAM_TILE_KIND = 'teamSteady'

/**
 * Creates a Teaming Option stamp of `kind` the way the user does: the Steady Team tile, which
 * creates a Steady Team centred on the click, then the type button of the team toolbar when
 * another kind is wanted. The three other kinds have no tile, so this is the only gesture that
 * reaches them.
 */
export async function makeTeam(page: Page, kind: string, at: Pt): Promise<string> {
	const id = await make(page, TEAM_TILE_KIND, at)
	if (kind !== TEAM_TILE_KIND) {
		await page.getByTestId(`team-type-${kind}`).click()
	}
	const made = await readShape(page, id)
	if (made.kind !== kind) throw new Error(`no ${kind} was created, but a ${made.kind}`)
	return id
}

/** The team toolbar, shown above the only selected Teaming Option stamp. */
export function teamToolbar(page: Page) {
	return page.getByTestId('team-toolbar')
}

/** What the figure of a stamp says, read from its `data-part` nodes and never from a pixel. */
export interface TeamFigure {
	/** The circle is dashed (`data-dashed`). */
	dashed: boolean
	/** The length of each arrow in document units, left then right. */
	arrows: number[]
	/** The sides of the arrows, in the order of `arrows`. */
	sides: string[]
	/** The number of dots. */
	dots: number
}

/** Reads the drawing of the stamp `id`: the boundary, the arrow lengths and the dots. */
export async function teamFigure(page: Page, id: string): Promise<TeamFigure> {
	const node = page.getByTestId(`shape-${id}`)
	const circle = node.locator('[data-part="team-circle"]')
	await expect(circle).toHaveCount(1)
	const arrows = node.locator('[data-part="team-arrow"]')
	return {
		dashed: (await circle.getAttribute('data-dashed')) === 'true',
		arrows: await arrows.evaluateAll((nodes) =>
			nodes.map((n) => Number(n.getAttribute('data-length'))),
		),
		sides: await arrows.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-side') ?? '')),
		dots: await node.locator('[data-part="team-dot"]').count(),
	}
}

/** The kind the badge tile creates: one tile, whatever the number (spec `lifecycle-badges`). */
export const BADGE_TILE_KIND = 'lifecycleBadge'

/**
 * Creates a lifecycle badge the way the user does: the badge tile, then a click. The new badge
 * takes the next number; a test that wants another number types it in the toolbar.
 */
export async function makeBadge(page: Page, at: Pt): Promise<string> {
	return make(page, BADGE_TILE_KIND, at)
}

/** The badge toolbar, shown above the only selected lifecycle badge. */
export function badgeToolbar(page: Page) {
	return page.getByTestId('badge-toolbar')
}

/** The three controls of the badge toolbar. */
export function badgeControls(page: Page) {
	return {
		minus: page.getByTestId('badge-number-minus'),
		input: page.getByTestId('badge-number-input'),
		plus: page.getByTestId('badge-number-plus'),
	}
}

/** Types a number in the field of the badge toolbar and commits it with Enter. */
export async function setBadgeNumber(page: Page, n: number | string): Promise<void> {
	const { input } = badgeControls(page)
	await input.click()
	await input.fill(String(n))
	await page.keyboard.press('Enter')
}

/** The four Turf type buttons of the Turf toolbar, in their order. */
export function turfTypeButtons(page: Page) {
	return page.getByTestId('shape-toolbar').locator('button[data-testid^="turf-kind-"]')
}

/** The test ids of the Turf type buttons shown as pressed. */
export async function pressedTurfTypes(page: Page): Promise<string[]> {
	return turfTypeButtons(page).evaluateAll((nodes) =>
		nodes
			.filter((n) => n.getAttribute('aria-pressed') === 'true')
			.map((n) => (n.getAttribute('data-testid') ?? '').replace('turf-kind-', '')),
	)
}

/** Chooses a language in the menu of the language control, as the user would. */
export async function chooseLanguage(page: Page, code: 'en' | 'fr'): Promise<void> {
	await page.getByTestId('language-button').click()
	await page.getByTestId(`language-option-${code}`).click()
}

/**
 * Opens the fill palette of the Base toolbar (change `sub-palettes`, design D4): the toolbar holds
 * one fill button that shows the current fill, and the seven swatches moved into this palette.
 */
export async function openFillPalette(page: Page): Promise<void> {
	await page.getByTestId('base-fill').click()
	await page.getByTestId('base-fill-palette').waitFor({ state: 'visible' })
}

/** Gives the selected Base a fill through its palette: `key` is `none` or a hex without `#`. */
export async function chooseFill(page: Page, key: string): Promise<void> {
	await openFillPalette(page)
	await page.getByTestId(`base-fill-${key}`).click()
}

/**
 * Opens the colour palette of a selected Post-it (spec `post-it`): the Color button of its text
 * toolbar shows the current colour and opens the six swatches.
 */
export async function openPostItColorPalette(page: Page): Promise<void> {
	await page.getByTestId('post-it-color').click()
	await page.getByTestId('post-it-color-palette').waitFor({ state: 'visible' })
}

/** Gives the selected Post-it a colour: `yellow`, `pink`, `green`, `blue`, `orange` or `grey`. */
export async function choosePostItColor(page: Page, key: string): Promise<void> {
	await openPostItColorPalette(page)
	await page.getByTestId(`post-it-color-${key}`).click()
}

/** Keys held for the whole of a brush gesture, from before the press to after the release. */
export type HeldKey = 'Shift' | 'Control' | 'Alt'

export interface BrushOptions {
	/** Keys held down before the press and released after the gesture is over. */
	hold?: HeldKey[]
	/** Leave the button down at the end (the selection is then still live). */
	release?: boolean
	steps?: number
}

async function holding(page: Page, keys: HeldKey[], run: () => Promise<void>): Promise<void> {
	for (const k of keys) await page.keyboard.down(k)
	try {
		await run()
	} finally {
		for (const k of [...keys].reverse()) await page.keyboard.up(k)
	}
}

/**
 * Draws a selection rectangle with real mouse events: presses at `from`, moves to `to` (document
 * points) and releases unless asked not to. `hold: ['Shift']` holds Shift from the press on.
 */
export async function dragRect(
	page: Page,
	from: Pt,
	to: Pt,
	opts: BrushOptions = {},
): Promise<void> {
	await holding(page, opts.hold ?? [], () =>
		drag(page, from, to, { steps: opts.steps ?? 12, release: opts.release }),
	)
}

/**
 * Draws a lasso along a list of document points, with the Control key held unless `hold` says
 * otherwise: presses at the first point, moves along the others and releases unless asked not to.
 */
export async function drawLasso(page: Page, points: Pt[], opts: BrushOptions = {}): Promise<void> {
	const [first, ...rest] = points
	if (!first) throw new Error('a lasso needs points')
	await holding(page, opts.hold ?? ['Control'], async () => {
		await press(page, first)
		for (const p of rest) await moveTo(page, p, opts.steps ?? 6)
		if (opts.release !== false) await release(page)
	})
}

/** Which brush the page draws now: `rectangle`, `lasso` or none. */
export async function drawnBrush(page: Page): Promise<'rectangle' | 'lasso' | null> {
	if ((await page.getByTestId('brush-rectangle').count()) > 0) return 'rectangle'
	if ((await page.getByTestId('brush-lasso').count()) > 0) return 'lasso'
	return null
}

/** The box of the drawn selection rectangle in client pixels, or null when none is drawn. */
export async function brushRectBox(page: Page) {
	const el = page.getByTestId('brush-rectangle')
	return (await el.count()) === 0 ? null : el.boundingBox()
}

/**
 * Presses the rotation handle of a shape and drags the pointer to a point `degrees` clockwise
 * around its centre, at the distance of the handle, then releases (spec `rotation`). The press is
 * the drawn handle, so a handle off its corner fails here. With `shift` the key is held from the
 * press to the release.
 */
export async function rotateBy(
	page: Page,
	id: string,
	degrees: number,
	opts: { shift?: boolean } = {},
): Promise<void> {
	const handle = await rotationHandle(page)
	if (!handle) throw new Error(`no rotation handle for ${id}`)
	const centre = await turnedCenterOf(page, id)
	const radius = Math.hypot(handle.x - centre.x, handle.y - centre.y)
	const start = Math.atan2(handle.y - centre.y, handle.x - centre.x)
	const end = start + degrees / (180 / Math.PI)
	const to = {
		x: centre.x + radius * Math.cos(end),
		y: centre.y + radius * Math.sin(end),
	}
	if (opts.shift) await page.keyboard.down('Shift')
	try {
		await drag(page, { x: handle.x, y: handle.y }, to)
	} finally {
		if (opts.shift) await page.keyboard.up('Shift')
	}
}

/** Turns a shape from its current angle to `degrees` with the rotation handle. */
export async function rotateTo(
	page: Page,
	id: string,
	degrees: number,
	opts: { shift?: boolean } = {},
): Promise<void> {
	const s = await readShape(page, id)
	await rotateBy(page, id, degrees - (s.angle ?? 0), opts)
}

/** The document point of one of the eight resize handles of a box. */
export function handlePoint(
	name: 'tl' | 't' | 'tr' | 'r' | 'br' | 'b' | 'bl' | 'l',
	b: { x: number; y: number; w: number; h: number },
) {
	const col = { tl: 0, t: 0.5, tr: 1, r: 1, br: 1, b: 0.5, bl: 0, l: 0 }[name]
	const row = { tl: 0, t: 0, tr: 0, r: 0.5, br: 1, b: 1, bl: 1, l: 0.5 }[name]
	return { x: b.x + b.w * col, y: b.y + b.h * row }
}
