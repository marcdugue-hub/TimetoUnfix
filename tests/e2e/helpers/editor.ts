import { expect, type Page } from '@playwright/test'
import type {
	Camera,
	Document,
	HistoryCounts,
	Input,
	Shape,
} from '../../../apps/editor/src/core-pkg/board'

export interface Pt {
	x: number
	y: number
}

export interface Rect {
	x: number
	y: number
	w: number
	h: number
}

/** Opens the board page with the e2e hook enabled and waits until it is ready. */
export async function openEditor(page: Page, query = ''): Promise<void> {
	await page.goto(`/?e2e=1${query}`)
	await page.waitForFunction(() => window.__e2e?.ready === true)
}

/** True when the page runs on a macOS user agent (Cmd shortcuts). */
export async function isMac(page: Page): Promise<boolean> {
	return page.evaluate(() => /Mac/i.test(navigator.platform))
}

/** Document point to client (viewport) coordinates, as used by the Playwright mouse. */
export async function toScreen(page: Page, p: Pt): Promise<Pt> {
	return page.evaluate((pt) => {
		const hook = window.__e2e
		if (!hook) throw new Error('hook not ready')
		return hook.toScreen(pt)
	}, p)
}

/**
 * The pages whose user chose French (`chooseLanguage`): a new document is English whatever the
 * host locale (spec `i18n`), so `seed`, which replaces the whole document, keeps the choice.
 */
const chosenFrench = new WeakSet<Page>()

/** Remembers the language the user chose on a page, for `seed`. */
export function rememberLanguage(page: Page, code: 'en' | 'fr'): void {
	if (code === 'fr') chosenFrench.add(page)
	else chosenFrench.delete(page)
}

/**
 * Replaces the document. Fixture setup only, never the behavior under test. A page where the user
 * chose French keeps French unless the document says otherwise.
 */
export async function seed(page: Page, doc: Document): Promise<void> {
	const seeded =
		chosenFrench.has(page) && doc.language === undefined ? { ...doc, language: 'fr' } : doc
	await page.evaluate((d) => window.__e2e?.seed(d), seeded)
}

/** Fixture: places the camera. */
export async function setCamera(page: Page, camera: Camera): Promise<void> {
	await page.evaluate((c) => window.__e2e?.setCamera(c), camera)
}

/**
 * Waits until the camera rests (change `online-pan-fluidity`, design D3): the board root no longer
 * carries `data-camera-moving`, so that every shadow is drawn again.
 */
export async function cameraRested(page: Page): Promise<void> {
	await expect(page.getByTestId('board')).not.toHaveAttribute('data-camera-moving', /.*/)
}

/**
 * Asserts that every shape is drawn where the document and the camera put it: the bounding box
 * of its SVG element starts at the screen position of its document position.
 *
 * The default tolerance covers the 2 px stroke: the box Chromium reports for an SVG element
 * includes it (measured: 2 px wider and 1 px to the left, so tolerance 1 is not enough).
 */
export async function expectDrawnAsDocument(page: Page, tolerance = 2): Promise<void> {
	for (const s of await readShapes(page)) {
		const at = await toScreen(page, { x: s.x, y: s.y })
		// The figure of the shape, not the whole group: the pictogram of a Base sits astride the
		// outline and its label is cut inside the box, so the group is not the box.
		const figure = page
			.getByTestId(`shape-${s.id}`)
			.locator('[data-part="body"], [data-part="line"], [data-part="disc"]')
			.first()
		const box = await figure.boundingBox()
		if (!box) throw new Error(`shape ${s.id} is not drawn`)
		const zoom = (await readCamera(page)).zoom
		for (const [what, got, want] of [
			['x', box.x, at.x],
			['y', box.y, at.y],
			['width', box.width, s.w * zoom],
			['height', box.height, s.h * zoom],
		] as const) {
			if (Math.abs(got - want) > tolerance) {
				throw new Error(`${s.id} ${what}: drawn ${got}, document says ${want}`)
			}
		}
	}
}

export async function readDocument(page: Page): Promise<Document> {
	return page.evaluate(() => {
		const hook = window.__e2e
		if (!hook) throw new Error('hook not ready')
		return hook.readDocument()
	})
}

/**
 * The document without the language of its window: what a change of language must never touch
 * (spec `i18n`, "Switching leaves the session as it is"). The language itself is asserted apart,
 * because choosing one does write it into the document (spec `document-file`).
 */
export function withoutLanguage(document: Document): Omit<Document, 'language'> {
	const { language: _language, ...rest } = document
	return rest
}

/** Every shape of the document, in paint order. */
export async function readShapes(page: Page): Promise<Shape[]> {
	return (await readDocument(page)).shapes
}

export async function readShape(page: Page, id: string): Promise<Shape> {
	const found = (await readShapes(page)).find((s) => s.id === id)
	if (!found) throw new Error(`shape not found: ${id}`)
	return found
}

/**
 * The route of a connector as the core computed it (spec `connectors`): the points its line passes
 * through, in document units.
 */
export async function readRoute(page: Page, id: string): Promise<Pt[]> {
	const s = (await readShape(page, id)) as Shape & { connector?: { points: [number, number][] } }
	if (!s.connector) throw new Error(`not a connector: ${id}`)
	return s.connector.points.map(([x, y]) => ({ x, y }))
}

export async function readHistory(page: Page): Promise<HistoryCounts> {
	return page.evaluate(() => {
		const hook = window.__e2e
		if (!hook) throw new Error('hook not ready')
		return hook.readHistory()
	})
}

export async function readCamera(page: Page): Promise<Camera> {
	return page.evaluate(() => {
		const hook = window.__e2e
		if (!hook) throw new Error('hook not ready')
		return hook.readCamera()
	})
}

/** Ids of the selected shapes. */
export async function selectedIds(page: Page): Promise<string[]> {
	return page.evaluate(() => {
		const hook = window.__e2e
		if (!hook) throw new Error('hook not ready')
		return hook.readSelection()
	})
}

/** The id of the shape open for editing, or null. */
export async function editingId(page: Page): Promise<string | null> {
	return page.evaluate(() => {
		const hook = window.__e2e
		if (!hook) throw new Error('hook not ready')
		return hook.readEditing()
	})
}

export async function eventLog(page: Page): Promise<Input[]> {
	return page.evaluate(() => window.__e2e?.eventLog() ?? [])
}

/** Axis-aligned box of an unrotated shape, or of a rectangle of the document. */
export function boxOf(s: Pick<Shape, 'x' | 'y' | 'w' | 'h'>): Rect {
	return { x: s.x, y: s.y, w: s.w, h: s.h }
}

/** Document-space center of an unrotated shape, optionally shifted. */
export async function centerOf(page: Page, id: string, dx = 0, dy = 0): Promise<Pt> {
	const s = await readShape(page, id)
	return { x: s.x + s.w / 2 + dx, y: s.y + s.h / 2 + dy }
}

/**
 * The document point under the pointer at the last pointer press, computed from the screen
 * position the page really sent to the core and the camera, so that engines which round the
 * pointer position do not matter.
 */
export async function lastPressInDocument(page: Page): Promise<Pt> {
	const log = await eventLog(page)
	const press = [...log].reverse().find((e) => e.type === 'pointerDown')
	if (press?.type !== 'pointerDown') throw new Error('no pointer press was recorded')
	const cam = await readCamera(page)
	return { x: press.x / cam.zoom + cam.x, y: press.y / cam.zoom + cam.y }
}

/** The font size the page drew the text of a shape with, in document units, or null if no text is drawn. */
export async function fontSizeOf(page: Page, id: string): Promise<number | null> {
	const text = page.getByTestId(`text-${id}`)
	if ((await text.count()) === 0) return null
	return Number(await text.getAttribute('data-fontsize'))
}

/** The box of the characters drawn for a shape, in client pixels, or null if no text is drawn. */
export async function textBox(page: Page, id: string): Promise<Rect | null> {
	return page.evaluate((shapeId) => {
		const el = document.querySelector(`[data-testid="text-${shapeId}"]`)
		if (!el) return null
		const range = document.createRange()
		range.selectNodeContents(el)
		const r = range.getBoundingClientRect()
		return { x: r.left, y: r.top, w: r.width, h: r.height }
	}, id)
}

/**
 * The box of the letters drawn for a shape, in client pixels: the union of the boxes of the runs of
 * non-space characters of its text nodes, so that neither the box of the paragraph around them nor
 * a space hanging past a wrap counts. Null when no text is drawn.
 */
export async function letterBox(page: Page, id: string): Promise<Rect | null> {
	return page.evaluate((shapeId) => {
		const root = document.querySelector(`[data-testid="text-${shapeId}"]`)
		if (!root) return null
		const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
		let left = Number.POSITIVE_INFINITY
		let top = Number.POSITIVE_INFINITY
		let right = Number.NEGATIVE_INFINITY
		let bottom = Number.NEGATIVE_INFINITY
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			// One range per run of non-space characters: a space that hangs past the end of a
			// wrapped line is not a letter.
			for (const run of (node.textContent ?? '').matchAll(/\S+/g)) {
				const range = document.createRange()
				range.setStart(node, run.index)
				range.setEnd(node, run.index + run[0].length)
				for (const r of range.getClientRects()) {
					left = Math.min(left, r.left)
					top = Math.min(top, r.top)
					right = Math.max(right, r.right)
					bottom = Math.max(bottom, r.bottom)
				}
			}
		}
		if (left === Number.POSITIVE_INFINITY) return null
		return { x: left, y: top, w: right - left, h: bottom - top }
	}, id)
}

/**
 * The box of the letters drawn for a shape, in the document units the core is told about
 * (`TextExtent`), or null when no text is drawn. It is what the tight box of a shape with no
 * text box hugs (`text-box-autofit`).
 */
export async function lettersOf(page: Page, id: string): Promise<Rect | null> {
	return toDocRect(page, await letterBox(page, id))
}

/**
 * The block of lines drawn for a shape, in document units: the union of the boxes of its
 * paragraphs, whose height is the one of their line boxes. It is what the vertical alignment of a
 * label places; the letters are not centred in their line box with every font (in Chromium the
 * rect of DejaVu Sans glyphs starts at the top of the line). Null when no text is drawn.
 */
export async function lineBlockOf(page: Page, id: string): Promise<Rect | null> {
	const box = await page.evaluate((shapeId) => {
		const root = document.querySelector(`[data-testid="text-${shapeId}"]`)
		if (!root || root.children.length === 0) return null
		let top = Number.POSITIVE_INFINITY
		let bottom = Number.NEGATIVE_INFINITY
		let left = Number.POSITIVE_INFINITY
		let right = Number.NEGATIVE_INFINITY
		for (const child of root.children) {
			const r = child.getBoundingClientRect()
			left = Math.min(left, r.left)
			top = Math.min(top, r.top)
			right = Math.max(right, r.right)
			bottom = Math.max(bottom, r.bottom)
		}
		return { x: left, y: top, w: right - left, h: bottom - top }
	}, id)
	return toDocRect(page, box)
}

/** A rectangle of client pixels in the document units of the board. */
async function toDocRect(page: Page, box: Rect | null): Promise<Rect | null> {
	if (!box) return null
	const camera = await readCamera(page)
	const board = await page.getByTestId('board').boundingBox()
	if (!board) return null
	return {
		x: (box.x - board.x) / camera.zoom + camera.x,
		y: (box.y - board.y) / camera.zoom + camera.y,
		w: box.w / camera.zoom,
		h: box.h / camera.zoom,
	}
}

/**
 * A point on the letters of a shape, in document units, as the gesture helpers take it: a press
 * there lands inside its text box, which hugs the text (`text-box-autofit`) instead of filling the
 * default area of its kind.
 */
export async function textPoint(page: Page, id: string): Promise<Pt> {
	const box = await lettersOf(page, id)
	if (!box) throw new Error(`no text is drawn for ${id}`)
	return { x: box.x + box.w / 2, y: box.y + box.h / 2 }
}

/** The box of a shape on the screen, from the document and the camera. */
export async function screenBox(page: Page, id: string): Promise<Rect> {
	const s = await readShape(page, id)
	const at = await toScreen(page, { x: s.x, y: s.y })
	const zoom = (await readCamera(page)).zoom
	return { x: at.x, y: at.y, w: s.w * zoom, h: s.h * zoom }
}

/** A text of `n` words, for a paragraph that fills a post-it. */
export function words(n: number): string {
	return Array.from({ length: n }, (_, i) => `mot${i % 10}`).join(' ')
}

/** The font size a text would get in a box, computed afresh by the page, in the font it names. */
export async function fitFor(
	page: Page,
	text: string,
	w: number,
	h: number,
	kind = 'postIt',
	font?: string,
	box?: { x: number; y: number; w: number; h: number },
): Promise<number | null> {
	return page.evaluate(
		([k, t, bw, bh, f, b]) =>
			window.__e2e?.fit(
				k as string,
				t as string,
				bw as number,
				bh as number,
				f as string | undefined,
				b as { x: number; y: number; w: number; h: number } | undefined,
			) ?? null,
		[kind, text, w, h, font, box] as const,
	)
}

/**
 * The text box the page draws (`text-box`, design D4): its rectangle in client pixels as drawn on
 * the board, its four numbers in document units as the group carries them, and the names of the
 * eight handles it shows. `box` is null when no text box outline is drawn.
 */
export interface TextBoxReadout {
	box: Rect | null
	document: Rect | null
	handles: string[]
}

export async function textBoxOf(page: Page): Promise<TextBoxReadout> {
	return page.getByTestId('board').evaluate((root) => {
		const group = root.querySelector('[data-text-box]')
		if (!group) return { box: null, document: null, handles: [] }
		const outline = group.querySelector('[data-part="outline"]') ?? group
		const num = (el: Element | null, attribute: string) =>
			Number(el?.getAttribute(attribute) ?? Number.NaN)
		// The outline is drawn in screen pixels in the coordinate system of the board; the helper
		// answers in client pixels, like every other box of the helpers.
		const board = root.getBoundingClientRect()
		return {
			box: {
				x: num(outline, 'x') + board.left,
				y: num(outline, 'y') + board.top,
				w: num(outline, 'width'),
				h: num(outline, 'height'),
			},
			document: {
				x: num(group, 'data-x'),
				y: num(group, 'data-y'),
				w: num(group, 'data-w'),
				h: num(group, 'data-h'),
			},
			handles: [...group.querySelectorAll('[data-testid^="text-box-handle-"]')]
				.map((n) => n.getAttribute('data-testid') ?? '')
				.filter((id) => !id.startsWith('text-box-handle-hit-'))
				.map((id) => id.slice('text-box-handle-'.length)),
		}
	})
}

/** The handle of the text box named `name`, or its hit zone with `hit`. */
export function textBoxHandle(page: Page, name: string) {
	return page.getByTestId(`text-box-handle-${name}`)
}

export function textBoxHandleHit(page: Page, name: string) {
	return page.getByTestId(`text-box-handle-hit-${name}`)
}

/** The computed font family of the text drawn for a shape, or null when it draws none. */
export async function fontFamilyOf(page: Page, id: string): Promise<string | null> {
	const text = page.getByTestId(`text-${id}`)
	if ((await text.count()) === 0) return null
	return text.evaluate((el) => getComputedStyle(el).fontFamily)
}

/** The computed color of the text drawn for a shape, or null when it draws none. */
export async function textColorOf(page: Page, id: string): Promise<string | null> {
	const text = page.getByTestId(`text-${id}`)
	if ((await text.count()) === 0) return null
	return text.evaluate((el) => getComputedStyle(el).color)
}

/** The computed font family of the open text editor, or null when none is open. */
export async function fontFamilyOfEditor(page: Page): Promise<string | null> {
	const input = page.getByTestId('text-editor-input')
	if ((await input.count()) === 0) return null
	return input.evaluate((el) => getComputedStyle(el).fontFamily)
}

/** The computed color of the open text editor, or null when none is open. */
export async function textColorOfEditor(page: Page): Promise<string | null> {
	const input = page.getByTestId('text-editor-input')
	if ((await input.count()) === 0) return null
	return input.evaluate((el) => getComputedStyle(el).color)
}

/** The color of the first link drawn in the text of a shape, or null when it holds none. */
export async function linkColorOf(page: Page, id: string): Promise<string | null> {
	const link = page.getByTestId(`text-${id}`).locator('a')
	if ((await link.count()) === 0) return null
	return link.first().evaluate((el) => getComputedStyle(el).color)
}

/** The text shown by the text editor that is open, or null when none is. */
export async function editorText(page: Page): Promise<string | null> {
	const input = page.getByTestId('text-editor-input')
	if ((await input.count()) === 0) return null
	return input.evaluate((el) => (el as HTMLElement).innerText.replace(/\n$/, ''))
}

declare global {
	interface Window {
		__caretMoved?: Promise<void>
	}
}

/**
 * Presses a key that collapses the selection of the open text to a caret, and returns once the
 * editor has taken the caret into account. ProseMirror learns the selection from a
 * `selectionchange` event, which the browser raises after the key: a shortcut pressed right away (a
 * paste) would still act on the old selection and replace it. The listener is added after the
 * editor's own, so it runs once the editor has seen the change; it skips the events that are still
 * on their way from an earlier selection (Select all), by waiting for a collapsed selection.
 */
export async function moveCaret(page: Page, key: string): Promise<void> {
	await page.evaluate(() => {
		window.__caretMoved = new Promise<void>((resolve) => {
			const onChange = () => {
				if (!window.getSelection()?.isCollapsed) return
				document.removeEventListener('selectionchange', onChange)
				setTimeout(resolve, 0)
			}
			document.addEventListener('selectionchange', onChange)
		})
	})
	await page.keyboard.press(key)
	await page.evaluate(() => window.__caretMoved)
}

/** The `data-fontsize` of the text editor that is open. */
export async function editorFontSize(page: Page): Promise<number | null> {
	const input = page.getByTestId('text-editor-input')
	if ((await input.count()) === 0) return null
	return Number(await input.getAttribute('data-fontsize'))
}

/**
 * The first word of each line of the text drawn in an element, found from the position of every
 * word: two words are on the same line when their tops are the same.
 */
export async function lineStarts(page: Page, selector: string): Promise<string[]> {
	return page.evaluate((sel) => {
		const root = document.querySelector(sel)
		if (!root) return []
		const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
		const starts: string[] = []
		let lastTop: number | null = null
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			const text = node.textContent ?? ''
			for (const m of text.matchAll(/\S+/g)) {
				const range = document.createRange()
				range.setStart(node, m.index ?? 0)
				range.setEnd(node, (m.index ?? 0) + m[0].length)
				const top = Math.round(range.getBoundingClientRect().top)
				if (lastTop === null || Math.abs(top - lastTop) > 2) {
					starts.push(m[0])
					lastTop = top
				}
			}
		}
		return starts
	}, selector)
}

/**
 * The words of the text in an element that are cut in the middle by a line break: a word whose
 * characters are on two lines. A hyphen is a place where a line may break, so the pieces of a
 * hyphenated word are tested apart.
 */
export async function brokenWords(page: Page, selector: string): Promise<string[]> {
	return page.evaluate((sel) => {
		const root = document.querySelector(sel)
		if (!root) return []
		const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
		const broken: string[] = []
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			for (const m of (node.textContent ?? '').matchAll(/[^\s-]+/g)) {
				const range = document.createRange()
				range.setStart(node, m.index ?? 0)
				range.setEnd(node, (m.index ?? 0) + m[0].length)
				const lines = new Set([...range.getClientRects()].map((r) => Math.round(r.top)))
				if (lines.size > 1) broken.push(m[0])
			}
		}
		return broken
	}, selector)
}

/** What the text editor itself holds as its selection (not the browser's). */
export async function editorSelection(
	page: Page,
): Promise<{ from: number; to: number; text: string } | null> {
	return page.evaluate(() => window.__e2e?.readEditorSelection() ?? null)
}

/**
 * A drawn part of a shape: `body` (the figure of a kind), `rim`, `card` and `line` (the three
 * layers of the double outline of a Forum), `icon` (the pictogram) or `label` (the text area).
 */
export function part(page: Page, id: string, name: string) {
	return page.getByTestId(`shape-${id}`).locator(`[data-part="${name}"]`)
}

/**
 * True when the shape is drawn as a marker (spec `base-marker`): a ring, a house inside and its
 * name below, instead of the outline and the label of a Base. The scene writes the mode on the
 * group of the shape, so the test reads the drawing and never a pixel.
 */
export async function markerOf(page: Page, id: string): Promise<boolean> {
	const group = page.getByTestId(`shape-${id}`)
	if ((await group.count()) === 0) return false
	return (await group.getAttribute('data-marker')) === 'true'
}

/**
 * The box of the name drawn below the ring of a marker, in client pixels, or null when no name is
 * drawn. It is the `label` part of the drawing, in the field of an avatar name.
 */
export async function nameBoxOf(page: Page, id: string): Promise<Rect | null> {
	const label = part(page, id, 'label')
	if ((await label.count()) === 0) return null
	const box = await label.first().boundingBox()
	return box && { x: box.x, y: box.y, w: box.width, h: box.height }
}

/**
 * The grid layer and its one pattern, as the page draws them (`grid-snap`). A hidden layer keeps
 * `display="none"`; the tile is `width` by `height` screen pixels and the dot its centre. The
 * page has no node per dot, so the readout counts the patterns and the circles of the pattern.
 */
export interface GridReadout {
	/** `none` when the layer is hidden, `missing` when the page draws no layer. */
	display: string
	width: number
	height: number
	cx: number
	cy: number
	r: number
	fill: string
	transform: string
	patterns: number
	dots: number
}

export async function readGrid(page: Page): Promise<GridReadout> {
	return page.getByTestId('board').evaluate((root) => {
		const layer = root.querySelector('[data-testid="grid-layer"]')
		const patterns = root.querySelectorAll('[data-testid="grid-pattern"]')
		const pattern = patterns[0] ?? null
		const dot = pattern?.querySelector('circle') ?? null
		const num = (el: Element | null, attribute: string) =>
			Number(el?.getAttribute(attribute) ?? Number.NaN)
		return {
			display: layer?.getAttribute('display') ?? 'missing',
			width: num(pattern, 'width'),
			height: num(pattern, 'height'),
			cx: num(dot, 'cx'),
			cy: num(dot, 'cy'),
			r: num(dot, 'r'),
			fill: dot?.getAttribute('fill') ?? '',
			transform: pattern?.getAttribute('patternTransform') ?? '',
			patterns: patterns.length,
			dots: pattern?.querySelectorAll('circle').length ?? 0,
		}
	})
}

/** The children of the board SVG in DOM order: their `data-testid`, or their tag name. */
export async function boardChildren(page: Page): Promise<string[]> {
	return page
		.getByTestId('board')
		.evaluate((root) =>
			[...root.children].map((n) => n.getAttribute('data-testid') ?? n.tagName.toLowerCase()),
		)
}

/**
 * True when the grid layer comes before every drawn shape in document order, so that no dot is
 * ever painted over a shape (`grid-snap`, "The grid is drawn under every shape").
 */
export async function gridIsBeforeShapes(page: Page): Promise<boolean> {
	return page.getByTestId('board').evaluate((root) => {
		const grid = root.querySelector('[data-testid="grid-layer"]')
		const shapes = [...root.querySelectorAll('[data-shape-id]')]
		return (
			grid !== null &&
			shapes.length > 0 &&
			shapes.every(
				(s) => (grid.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
			)
		)
	})
}

/** The ids of the drawn shapes in paint order, read from the drawing and not from the document. */
export async function drawnOrder(page: Page): Promise<string[]> {
	return page
		.locator('[data-shape-id]')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-shape-id') ?? ''))
}

/**
 * One guide line as the page draws it (`alignment-guides`, design D6): its orientation, the line
 * (`at`) and its span on the cross axis, in document coordinates, and its order in the layer.
 */
export interface GuideLineReadout {
	testId: string
	index: number
	axis: string
	at: number
	from: number
	to: number
}

/** One size marker of a match: its value and the two boxes it is drawn on, in document coordinates. */
export interface SizeMarkerReadout {
	testId: string
	index: number
	axis: string
	value: number
	/** One entry per box (`data-box="0"` and `"1"`): the line along its edge. */
	lines: { box: number; at: number; from: number; to: number }[]
	/** The end ticks, two per box. */
	ticks: number
}

export interface GuidesReadout {
	lines: GuideLineReadout[]
	sizes: SizeMarkerReadout[]
}

/**
 * The guides the page draws, read from the DOM of the guides layer by `data-testid` and never from
 * pixels (`alignment-guides`, design D6). Empty lists when no guide is drawn.
 */
export async function readGuides(page: Page): Promise<GuidesReadout> {
	return page.getByTestId('board').evaluate((root) => {
		const layer = root.querySelector('[data-testid="guides"]')
		const num = (el: Element | null, attribute: string) =>
			Number(el?.getAttribute(attribute) ?? Number.NaN)
		const coordinates = (el: Element) => ({
			at: num(el, 'data-at'),
			from: num(el, 'data-from'),
			to: num(el, 'data-to'),
		})
		const lines = layer
			? [...layer.children]
					.filter((n) => n.getAttribute('data-testid')?.startsWith('guide-line-'))
					.map((n, index) => ({
						testId: n.getAttribute('data-testid') ?? '',
						index,
						axis: n.getAttribute('data-axis') ?? '',
						...coordinates(n),
					}))
			: []
		const sizes = layer
			? [...layer.children]
					.filter((n) => n.getAttribute('data-testid')?.startsWith('guide-size-'))
					.map((n, index) => {
						const markers = [...n.querySelectorAll('[data-part="line"]')].map((el) => ({
							box: Number(el.getAttribute('data-box') ?? Number.NaN),
							...coordinates(el),
						}))
						return {
							testId: n.getAttribute('data-testid') ?? '',
							index,
							axis: n.getAttribute('data-axis') ?? '',
							value: num(n, 'data-value'),
							lines: markers,
							ticks: n.querySelectorAll('[data-part="tick"]').length,
						}
					})
			: []
		return { lines, sizes }
	})
}

/** A box placed at `(x, y)` and turned about that point by `angle` degrees, clockwise. */
export interface TurnedBox {
	x: number
	y: number
	w: number
	h: number
	angle?: number
}

const DEGREES = 180 / Math.PI

/** The world point of a local point of a turned box, in document units (`apps/editor/src/app/board/rotation.ts`). */
export function turnedPoint(b: TurnedBox, local: Pt): Pt {
	const t = (b.angle ?? 0) / DEGREES
	const cos = Math.cos(t)
	const sin = Math.sin(t)
	return {
		x: b.x + local.x * cos - local.y * sin,
		y: b.y + local.x * sin + local.y * cos,
	}
}

/** The four corners of a turned box, in document units, from the top-left one and clockwise. */
export function cornersOfBox(b: TurnedBox): Pt[] {
	return [
		turnedPoint(b, { x: 0, y: 0 }),
		turnedPoint(b, { x: b.w, y: 0 }),
		turnedPoint(b, { x: b.w, y: b.h }),
		turnedPoint(b, { x: 0, y: b.h }),
	]
}

/** The axis-aligned box of the turned outline of a box, in document units. */
export function turnedBoxBounds(b: TurnedBox): Rect {
	const points = cornersOfBox(b)
	const xs = points.map((p) => p.x)
	const ys = points.map((p) => p.y)
	const left = Math.min(...xs)
	const top = Math.min(...ys)
	return { x: left, y: top, w: Math.max(...xs) - left, h: Math.max(...ys) - top }
}

/** The four corners of the turned outline of a drawn shape, in document units. */
export async function turnedCorners(page: Page, id: string): Promise<Pt[]> {
	return cornersOfBox(await readShape(page, id))
}

/** The axis-aligned box of the turned outline of a drawn shape, in document units. */
export async function turnedBounds(page: Page, id: string): Promise<Rect> {
	return turnedBoxBounds(await readShape(page, id))
}

/** The box of a turned shape on the screen, from the document and the camera. */
export async function turnedScreenBounds(page: Page, id: string): Promise<Rect> {
	const b = await turnedBounds(page, id)
	const at = await toScreen(page, { x: b.x, y: b.y })
	const zoom = (await readCamera(page)).zoom
	return { x: at.x, y: at.y, w: b.w * zoom, h: b.h * zoom }
}

/** The centre of a turned shape in document units: the point a rotation keeps fixed. */
export async function turnedCenterOf(page: Page, id: string): Promise<Pt> {
	const s = await readShape(page, id)
	const t = (s.angle ?? 0) / DEGREES
	return {
		x: s.x + (s.w / 2) * Math.cos(t) - (s.h / 2) * Math.sin(t),
		y: s.y + (s.w / 2) * Math.sin(t) + (s.h / 2) * Math.cos(t),
	}
}

/** The rotation handle of the only selected note, as the page draws it. */
export interface RotationHandleReadout {
	/** The centre of the handle, in document units, as the core computed it. */
	x: number
	y: number
	fill: string
	/** The shape the handle belongs to. */
	shape: string
}

export function rotationHandleLocator(page: Page) {
	return page.getByTestId('rotate-handle')
}

/** The drawn rotation handle of the only selected note, or null when none is drawn. */
export async function rotationHandle(page: Page): Promise<RotationHandleReadout | null> {
	const handle = rotationHandleLocator(page)
	if ((await handle.count()) === 0) return null
	return handle.evaluate((el) => ({
		x: Number(el.getAttribute('data-x')),
		y: Number(el.getAttribute('data-y')),
		fill: el.getAttribute('data-fill') ?? '',
		shape: el.getAttribute('data-shape') ?? '',
	}))
}

/** The centre of a drawn handle of the eight resize handles, in client pixels. */
export async function handleBox(page: Page, name: string) {
	return page.getByTestId(`handle-${name}`).boundingBox()
}

/**
 * True when the drawn text of a shape is cut (change `text-size`, design D5): `overflow: hidden` on
 * its element or on an ancestor inside the drawing of the shape, or a clip path on one of them.
 */
export async function textClipped(page: Page, id: string): Promise<boolean> {
	return page.evaluate((shapeId) => {
		const root = document.querySelector(`[data-testid="text-${shapeId}"]`)
		if (!root) throw new Error(`no drawn text for ${shapeId}`)
		const stop = document.querySelector(`[data-testid="shape-${shapeId}"]`)
		for (let node: Element | null = root; node && node !== stop; node = node.parentElement) {
			const style = getComputedStyle(node)
			if (style.overflow.includes('hidden') || style.overflow.includes('clip')) return true
			if (node.getAttribute('clip-path') || (style.clipPath && style.clipPath !== 'none'))
				return true
			if (style.visibility === 'hidden') return true
		}
		return false
	}, id)
}

/** The box of a shape on the screen, in client pixels, from its document box. */
export async function screenBoxOf(
	page: Page,
	s: { x: number; y: number; w: number; h: number },
): Promise<Rect> {
	const a = await toScreen(page, { x: s.x, y: s.y })
	const b = await toScreen(page, { x: s.x + s.w, y: s.y + s.h })
	return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y }
}
