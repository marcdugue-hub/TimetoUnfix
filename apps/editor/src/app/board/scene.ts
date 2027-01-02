import type {
	Brush,
	Camera,
	Connector,
	Delta,
	DropGhost,
	GroupOutline,
	Guide,
	LegendRow,
	Outline,
	PathHandles,
	Shape,
	ShapeDef,
	SizeGuide,
	Stage,
	TextSizes,
} from '../../core-pkg/board'
import { type Key, type Language, translate } from '../../i18n'
import { iconNode } from '../icons'
import { type StoredBox, textArea } from '../text/area'
import { fontFamily, fontStack } from '../text/fonts'
import type { TextLayout } from '../text/layout'
import { documentFamilySize, FRAME_NAME_SIZE, LEGEND_NAME_SIZE } from '../text/size'
import { exactText, textSpecFor, textSpecOf } from '../text/spec'
import { effectiveVerticalAlign } from '../text/valign'
import { badgeNumber } from './badge'
import {
	connectorAttributes,
	connectorHeads,
	connectorPath,
	type LabelCut,
	labelCut,
} from './connector'
import {
	avatarLayer,
	DISC_FILL,
	figure,
	fillLayer,
	iconLayer,
	markerLayer,
	SELECTION_COLOR,
	svg,
} from './figure'
import { gridDotColor } from './grid-color'
import { drawImage } from './image-layer'
import type { LegendLayout } from './legend'
import { legendLayer } from './legend-layer'
import { isMarker } from './marker'
import { cornersOf, turnedPoint } from './rotation'
import { bodyOf, CameraRest, SHADOW, SHADOW_FILTER, SHADOW_ID, shadowTransforms } from './shadow'

const XHTML_NS = 'http://www.w3.org/1999/xhtml'

/** Where a shape is drawn: its origin and its angle in degrees, clockwise on the screen. */
function placement(s: { x: number; y: number; angle?: number }): string {
	return `translate(${s.x} ${s.y}) rotate(${s.angle ?? 0})`
}

/** The angle a shape is drawn with: its own for a kind that rotates, 0 for every other kind
 * (spec `rotation`, design D1: an angle read for a Crew is kept and never drawn). */
function angleOf(s: Shape, def: ShapeDef | undefined): number {
	return def?.rotatable ? (s.angle ?? 0) : 0
}

/**
 * The "+" of an additive region, at a screen point: two lines of ten pixels, two pixels wide, on a
 * white halo, placed twelve pixels right and down from the pointer. A drawing of the page, above
 * the shapes and taking no pointer event (`board-interaction`, design D5).
 */
function plusAt(x: number, y: number): SVGGElement {
	const cx = x + ADD_OFFSET
	const cy = y + ADD_OFFSET
	const group = svg('g')
	group.setAttribute('data-testid', 'brush-add')
	group.setAttribute('pointer-events', 'none')
	const arms = [
		{ x1: cx - ADD_ARM, y1: cy, x2: cx + ADD_ARM, y2: cy },
		{ x1: cx, y1: cy - ADD_ARM, x2: cx, y2: cy + ADD_ARM },
	]
	for (const halo of [true, false]) {
		for (const arm of arms) {
			group.append(
				svg('line', {
					...arm,
					stroke: halo ? ADD_HALO : ADD_COLOR,
					'stroke-width': halo ? ADD_HALO_WIDTH : ADD_WIDTH,
					'stroke-linecap': 'round',
				}),
			)
		}
	}
	return group
}

/**
 * The box of what the group of a shape draws, in the frame of the shape. The group of the shadow of
 * a turned shape is turned back and holds its body turned again (design D3): the two transforms
 * cancel, but the box of a group maps each child box through its transform as an axis-aligned box,
 * which would widen it. Its body is then measured in its own frame, which is the frame of the shape.
 */
function localBox(node: SVGGElement): { x: number; y: number; width: number; height: number } {
	const turned = node.querySelector(':scope > [data-part="surface"][transform]')
	if (!turned) return node.getBBox()
	let box: { left: number; top: number; right: number; bottom: number } | undefined
	for (const child of node.children) {
		if (!(child instanceof SVGGraphicsElement)) continue
		const target = child === turned ? child.firstElementChild : child
		if (!(target instanceof SVGGraphicsElement)) continue
		const b = target.getBBox()
		if (b.width === 0 && b.height === 0) continue
		box = box
			? {
					left: Math.min(box.left, b.x),
					top: Math.min(box.top, b.y),
					right: Math.max(box.right, b.x + b.width),
					bottom: Math.max(box.bottom, b.y + b.height),
				}
			: { left: b.x, top: b.y, right: b.x + b.width, bottom: b.y + b.height }
	}
	if (!box) return node.getBBox()
	return { x: box.left, y: box.top, width: box.right - box.left, height: box.bottom - box.top }
}

interface Outlined {
	node: SVGGElement
	signature: string
}

/** A shape as the export reads it: the live group of the board, where it lies, and its shadow. */
export interface ExportPart {
	id: string
	/** The group the board draws for the shape. The export copies it and never draws a kind itself. */
	node: SVGGElement
	/** The box of what the group draws, in document coordinates. */
	rect: { x: number; y: number; w: number; h: number }
	/** The origin of the shape, which its group is turned about (`placement`). */
	origin: { x: number; y: number }
	/** The angle the group is drawn with, in degrees (0 for a kind that does not rotate). */
	angle: number
	shadow: boolean
	/** The width of the line of a connector. */
	line?: number
	/** The field of the label of a connector, which the box of the export holds (connector-label). */
	label?: { x: number; y: number; w: number; h: number }
}

interface Drawn {
	node: SVGGElement
	/** Where the shape is: it changes at every step of a move. */
	place: string
	/** What it looks like: its size and its text. */
	content: string
}

/**
 * The dot grid (`grid-snap`, design D2): dots every 20 document units, a disc of 1.2 screen pixels
 * painted by one pattern in screen space, hidden when the dots would be closer than 8 pixels.
 */
const GRID_SIZE = 20
const GRID_PATTERN_ID = 'grid-pattern'
const GRID_DOT_RADIUS = 1.2
/** The background of a page that holds none (V1 in `docs/business_needs/unfix/02-lire-le-schema.md`). */
const DEFAULT_BACKGROUND = '#f2f2f2'
const GRID_MIN_SPACING = 8

/** A positive remainder, so that the pattern offsets stay inside one tile. */
const mod = (value: number, tile: number) => ((value % tile) + tile) % tile

/** Side of a drawn handle and of the zone around it that shows the resize cursor, in screen pixels. */
const HANDLE_SIZE = 8
const HANDLE_ZONE = 12
/** The zone of a handle of a text box: the side of the handle drawn for it, since its box may be
 * one line high and the middle of it must stay a press on the box (`text-box-autofit`, D6). */
const TEXT_HANDLE_ZONE = 8
/** The side of the padlock of a locked element, in screen pixels (change `shape-lock`, design D4). */
const LOCK_SIZE = 16
const HANDLE_COLOR = '#2f80ed'
/** The blue of the interface, the line and the name of a frame (spec `frames`). */
const FRAME_COLOR = SELECTION_COLOR
/** The name of a frame: its size and its gap above the top edge, in screen pixels. */
const FRAME_NAME_GAP = 4
/** The font of the interface. */
const FRAME_FONT =
	'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
/** The radius of the disc on each end of a selected connector, in screen pixels (design D12). */
const END_HANDLE_RADIUS = 5
/** The radius of a control handle of a curve and the side of a knot, in screen pixels. */
const PATH_CONTROL_RADIUS = 4
const PATH_KNOT_SIZE = 9
/** The bar of a segment handle of a right-angle connector, in screen pixels (edit-orthogonal-connectors, design D4). */
const PATH_SEGMENT_LENGTH = 12
const PATH_SEGMENT_THICKNESS = 4
/** A connection handle (connectors-draw, design D7): a disc 10 screen pixels wide, ringed white. */
const CONNECT_HANDLE_RADIUS = 5
const CONNECT_HANDLE_RING = 1.5
/** The radius around a connection handle or an end handle that a press hits (design D1). */
const CONNECT_HANDLE_HIT = 7
/**
 * The rotation handle (spec `rotation`, design D4): a disc of `ROTATE_RADIUS` screen pixels in the
 * light green of the Platform Crew of the unFIX palette (V2, `docs/business_needs/unfix/02-lire-le-schema.md`), a
 * white ring of `ROTATE_RING` and a circular arrow of the dark grey of a Post-it text. It is drawn
 * in screen pixels, so its size does not follow the zoom.
 */
const ROTATE_COLOR = '#5afa84'
const ROTATE_RING_COLOR = '#ffffff'
const ROTATE_ARROW_COLOR = '#1f1f1f'
const ROTATE_RADIUS = 7
const ROTATE_RING = 2
const ROTATE_ARROW_RADIUS = 4
const ROTATE_ARROW_HEAD = 2.6
/** The look of the selection rectangle and lasso: a thin stroke and a light fill, in screen pixels. */
const BRUSH_STROKE = 1
const BRUSH_FILL = 'rgba(47, 128, 237, 0.1)'
/**
 * The "+" of a region that adds to the selection (`board-interaction`, design D5): the arms of the
 * cross in screen pixels, its distance right and down from the pointer, and its two strokes — a
 * white halo under a dark line. The page draws it; the core relays only the flag and the pointer.
 */
const ADD_ARM = 5
const ADD_OFFSET = 12
const ADD_COLOR = '#1b1b1b'
const ADD_HALO = '#ffffff'
const ADD_WIDTH = 2
const ADD_HALO_WIDTH = 4
/**
 * The alignment guides of a move and a resize (`alignment-guides`, design D6): one-pixel magenta
 * lines in the camera group, above the shapes and below the selection outline. The core gives
 * their document coordinates and the margin, so the page decides no alignment.
 */
const GUIDE_COLOR = '#ff2d95'
const GUIDE_STROKE = 1
/** The length of the end ticks of a size marker, in document units (the layer keeps a zoom cache). */
const GUIDE_TICK = 4

/** The handles, edges first so that a corner is on top of an edge when they overlap. */
const HANDLES = [
	{ name: 't', col: 0.5, row: 0, cursor: 'ns-resize' },
	{ name: 'r', col: 1, row: 0.5, cursor: 'ew-resize' },
	{ name: 'b', col: 0.5, row: 1, cursor: 'ns-resize' },
	{ name: 'l', col: 0, row: 0.5, cursor: 'ew-resize' },
	{ name: 'tl', col: 0, row: 0, cursor: 'nwse-resize' },
	{ name: 'tr', col: 1, row: 0, cursor: 'nesw-resize' },
	{ name: 'br', col: 1, row: 1, cursor: 'nwse-resize' },
	{ name: 'bl', col: 0, row: 1, cursor: 'nesw-resize' },
] as const

/**
 * Draws the deltas of the core as SVG. It decides nothing: positions, order and selection come
 * from the core. Elements are keyed by shape id and only touched when their signature changes.
 */
export class Scene {
	/** The grid: a screen-space rectangle filled by one pattern, under every shape (design D2). */
	private readonly gridLayer: SVGRectElement
	/** The shared shadow filter of the board, copied into an export that needs it. */
	private shadowFilter: SVGElement | undefined
	private readonly gridPattern: SVGPatternElement
	private readonly gridDot: SVGCircleElement
	private gridSignature = ''
	private readonly camera: SVGGElement
	private readonly shapes: SVGGElement
	/** The guides of a running gesture: in camera space, above the shapes and below the overlay. */
	private readonly guidesLayer: SVGGElement
	private guidesSignature = ''
	/**
	 * The ghost of a palette tile dragged over the board (change `palette-drag-drop`, design D4):
	 * in camera space, above the shapes and below the guides, half transparent, taking no press.
	 */
	private readonly ghostLayer: SVGGElement
	private ghostSignature = ''
	private readonly overlay: SVGGElement
	/** The resize handles: in screen pixels, outside the camera group, so they keep their size. */
	private readonly handles: SVGGElement
	/** The end handles of the selected connectors (connectors-model, design D12). */
	private readonly endHandles: SVGGElement
	/** The connection handles of the only selected shape or of the lit elements (connectors-draw). */
	private readonly connectionHandles: SVGGElement
	private connectionHandlesSignature = ''
	/**
	 * The outline and the eight handles of the selected text box, above the handles of the shape so
	 * that the box wins the press when the two overlap (spec `text-box`, design D4).
	 */
	private readonly textBoxLayer: SVGGElement
	/**
	 * The padlocks of the locked elements (change `shape-lock`, design D4): an interface layer in
	 * screen pixels, never read by the export and hidden in a presentation like the selection.
	 */
	private readonly lockLayer: SVGGElement
	private locksSignature = ''
	private textBoxSignature = ''
	/** The selection rectangle or lasso: in screen pixels too, above the shapes and below the handles. */
	private readonly brush: SVGGElement
	private brushSignature = ''
	/**
	 * The dashed boxes of the selected groups: in screen pixels, above the per-shape outlines and
	 * below the brush and the handles (`groups`, design D7).
	 */
	private readonly groupOutlines: SVGGElement
	private groupOutlinesSignature = ''
	private readonly drawn = new Map<string, Drawn>()
	/**
	 * The frames of the page (spec `frames`, design D10): in screen pixels, under the shapes, so that
	 * the line, the dashes and the name keep their screen size; never a group of the shapes layer,
	 * so that no export draws them.
	 */
	private readonly frameLayer: SVGGElement
	private readonly frameData = new Map<string, Shape>()
	private frameOrder: string[] = []
	private frameSignature = ''
	/** The name of each frame as last measured for the core (`NameExtent`, design D4). */
	private readonly measuredNames = new Map<string, string>()
	private readonly outlines = new Map<string, Outlined>()
	private cameraSignature = ''
	/** Tells when the camera moves, to rest the shadows meanwhile (design D3). */
	private readonly cameraRest: CameraRest
	/** The camera of the last delta, drawn again when the view of a presentation is cleared. */
	private lastCamera: Camera | null = null
	/**
	 * The view of a running presentation (change `presentation-mode`, design D4): while it is set,
	 * the camera group follows it instead of the camera of the core, and the layers of the editor
	 * (grid, frames, outlines, brush, handles, guides) are not shown.
	 */
	private viewOverride: Camera | null = null
	private handlesSignature = ''
	private endHandlesSignature = ''

	private readonly definitions = new Map<string, ShapeDef>()
	/** The last data of every drawn shape, to draw it again when what surrounds it changes. */
	private readonly data = new Map<string, Shape>()
	private selection: Outline[] = []
	/** The document setting: whether the body of every shape draws the shared shadow filter. */
	private shadows = true
	/**
	 * The text sizes the document gives to the families of elements (change `text-size-defaults`,
	 * design D5), from the last delta: every text is drawn and measured with them.
	 */
	private textSizes: TextSizes = {}
	/** The shape open for editing: its drawn text is hidden, the editor shows it instead. */
	private editing: string | null = null
	/** The height a shape open for editing needs, when it is more than the document says. */
	private growth: { id: string; h: number } | null = null

	/** The lifecycle stages a badge is drawn from (colour and icon by number). */
	private readonly stages: readonly Stage[]
	/** The language of the names a badge carries as its tooltip (spec `i18n`). */
	private language: Language = 'en'
	/**
	 * Where the rows of the legend come from (spec `legend`, design D7): the gateway reads them
	 * from the core, the only module that may. The scene asks when a delta touches the shapes while
	 * it holds a legend, and draws what it is given: the rows are never kept anywhere else.
	 */
	private legendSource: (() => readonly LegendRow[]) | undefined
	private legendRows: readonly LegendRow[] = []
	/** The legends drawn now, so that a delta that touches no legend costs nothing. */
	private readonly legendIds = new Set<string>()
	/**
	 * Where the blob URL of an asset comes from (spec `image-import`, design D5): the gateway makes
	 * one per asset and the scene draws the picture from it; the scene never holds bytes.
	 */
	private imageSource: ((assetId: string) => string | undefined) | undefined
	/**
	 * Where the point of the label of a connector comes from (connector-label, design D7): the
	 * gateway asks the core, so that the label is drawn where the core hits it.
	 */
	private labelPoint: ((connector: Connector) => { x: number; y: number }) | undefined
	/**
	 * The size of the open editor of a label, in document units, while a label is open: the line is
	 * cut behind it (connector-label, design D8). View state, never in the document.
	 */
	private labelEdit: { id: string; w: number; h: number } | null = null

	constructor(
		root: SVGSVGElement,
		definitions: readonly ShapeDef[],
		private readonly layout: TextLayout,
		stages: readonly Stage[] = [],
	) {
		this.stages = stages
		// The shadows rest while the camera moves (change `online-pan-fluidity`, design D2): one
		// attribute on the root, which a rule of the stylesheet reads to draw no filter.
		this.cameraRest = new CameraRest((moving) => {
			if (moving) root.setAttribute('data-camera-moving', '')
			else root.removeAttribute('data-camera-moving')
		})
		for (const def of definitions) this.definitions.set(def.key, def)
		this.gridLayer = svg('rect', {
			x: 0,
			y: 0,
			width: '100%',
			height: '100%',
			fill: `url(#${GRID_PATTERN_ID})`,
			'pointer-events': 'none',
			display: 'none',
		})
		this.gridLayer.setAttribute('data-testid', 'grid-layer')
		this.gridDot = svg('circle', { r: GRID_DOT_RADIUS, fill: gridDotColor(DEFAULT_BACKGROUND) })
		this.gridPattern = svg('pattern', {
			id: GRID_PATTERN_ID,
			patternUnits: 'userSpaceOnUse',
		})
		this.gridPattern.setAttribute('data-testid', GRID_PATTERN_ID)
		this.gridPattern.append(this.gridDot)
		const defs = this.defs()
		defs.append(this.gridPattern)
		this.camera = svg('g')
		this.shapes = svg('g')
		this.guidesLayer = svg('g', { 'pointer-events': 'none' })
		this.guidesLayer.setAttribute('data-testid', 'guides')
		this.ghostLayer = svg('g', { 'pointer-events': 'none', opacity: 0.5 })
		this.ghostLayer.setAttribute('data-testid', 'drop-ghost')
		this.overlay = svg('g', { 'pointer-events': 'none' })
		this.camera.append(this.shapes, this.ghostLayer, this.guidesLayer, this.overlay)
		this.groupOutlines = svg('g', { 'pointer-events': 'none' })
		this.brush = svg('g', { 'pointer-events': 'none' })
		this.handles = svg('g')
		this.endHandles = svg('g', { 'pointer-events': 'none' })
		this.connectionHandles = svg('g')
		this.connectionHandles.setAttribute('aria-hidden', 'true')
		this.textBoxLayer = svg('g')
		this.lockLayer = svg('g', { 'pointer-events': 'none' })
		this.lockLayer.setAttribute('data-testid', 'lock-layer')
		this.frameLayer = svg('g', { 'pointer-events': 'none' })
		this.frameLayer.setAttribute('data-testid', 'frame-layer')
		// The grid sits after `<defs>` and before the camera group: no dot is ever painted over a
		// shape, and a Base with no fill lets it show through (design D2). The frames lie between
		// them, behind every shape (spec `frames`).
		root.replaceChildren(
			defs,
			this.gridLayer,
			this.frameLayer,
			this.camera,
			this.groupOutlines,
			this.brush,
			this.handles,
			this.endHandles,
			this.connectionHandles,
			this.textBoxLayer,
			this.lockLayer,
		)
	}

	/** The shared resources of the drawing: today the one filter that draws every shadow. */
	private defs(): SVGDefsElement {
		const defs = svg('defs')
		const filter = svg('filter', {
			id: SHADOW_ID,
			x: '-100%',
			y: '-100%',
			width: '300%',
			height: '300%',
			'color-interpolation-filters': 'sRGB',
		})
		filter.setAttribute('data-testid', SHADOW_ID)
		filter.append(svg('feDropShadow', SHADOW))
		defs.append(filter)
		this.shadowFilter = filter
		return defs
	}

	/** Gives the scene the way to get the blob URL of the asset an image shows. */
	setImageSource(source: (assetId: string) => string | undefined): void {
		this.imageSource = source
	}

	/** Gives the scene the way to place the label of a connector on its route. */
	setLabelPoint(source: (connector: Connector) => { x: number; y: number }): void {
		this.labelPoint = source
	}

	/**
	 * The size of the open editor of the label of `id`, or null when no label is open: the cut of
	 * its line follows it as the text grows (connector-label, design D8).
	 */
	setLabelEdit(edit: { id: string; w: number; h: number } | null): void {
		const before = this.labelEdit
		if (before?.id === edit?.id && before?.w === edit?.w && before?.h === edit?.h) return
		this.labelEdit = edit
		for (const changed of new Set([before?.id ?? null, edit?.id ?? null])) this.redraw(changed)
	}

	/** The text sizes of the document, as the last delta gave them (change `text-size-defaults`). */
	currentTextSizes(): TextSizes {
		return this.textSizes
	}

	/** Gives the scene the way to read the rows of the legend. */
	setLegendSource(source: () => readonly LegendRow[]): void {
		this.legendSource = source
	}

	apply(delta: Delta): void {
		const toggled = delta.shadows !== this.shadows
		this.shadows = delta.shadows
		const resized = !sameTextSizes(this.textSizes, delta.textSizes)
		this.textSizes = delta.textSizes
		if (delta.reset) {
			this.shapes.replaceChildren()
			this.drawn.clear()
			this.data.clear()
			this.legendIds.clear()
			this.frameData.clear()
			this.frameOrder = []
		}
		for (const id of delta.removed) {
			this.drawn.get(id)?.node.remove()
			this.drawn.delete(id)
			this.data.delete(id)
			this.legendIds.delete(id)
			this.frameData.delete(id)
		}
		// A change to any shape may change a row of the legend, with the legend itself untouched:
		// the rows are read again and the legends drawn again (only the one whose rows changed
		// rebuilds, by its signature).
		const touched = delta.reset || delta.changed.length > 0 || delta.removed.length > 0
		const holdsLegend =
			this.legendIds.size > 0 || delta.changed.some((s) => this.definitions.get(s.kind)?.layout)
		if (touched && holdsLegend) this.legendRows = this.legendSource?.() ?? []
		for (const shape of delta.changed) {
			// A frame is drawn by the frame layer, never as a shape group (design D10).
			if (this.definitions.get(shape.kind)?.frame) this.frameData.set(shape.id, shape)
			else this.drawShape(shape)
		}
		// A change of the text sizes redraws every shape whose effective size changed: the size is
		// part of what a shape looks like, so the others keep their drawing.
		if (resized) for (const shape of [...this.data.values()]) this.drawShape(shape)
		if (delta.order) this.frameOrder = delta.order.filter((id) => this.frameData.has(id))
		if (touched && holdsLegend) {
			const drawnNow = new Set(delta.changed.map((s) => s.id))
			for (const id of this.legendIds) if (!drawnNow.has(id)) this.redraw(id)
		}
		if (delta.order)
			for (const id of delta.order) {
				const node = this.drawn.get(id)?.node
				if (node) this.shapes.append(node)
			}
		if (toggled) this.paintShadows()
		this.drawOutlines(delta.selection)
		// The dots follow the background of the current page (change `page-background`, design D6).
		const background =
			delta.pages.find((p) => p.id === delta.page)?.background ?? DEFAULT_BACKGROUND
		this.drawGrid(delta.grid, delta.camera, background)
		this.drawGroupOutlines(delta.groupOutlines, delta.camera)
		this.lastCamera = delta.camera
		this.drawCamera(this.viewOverride ?? delta.camera)
		this.drawFrames(delta.camera)
		this.drawGhost(delta.dropGhost)
		this.drawGuides(delta.guides, delta.sizeGuides)
		this.drawBrush(delta.brush, delta.camera)
		this.drawHandles(delta)
		this.drawEndHandles(delta)
		this.drawConnectionHandles(delta)
		this.drawTextBox(delta)
		this.drawLocks(delta.camera)
	}

	/**
	 * A padlock of 16 screen pixels at the top right corner of the box of every locked element on
	 * screen (change `shape-lock`, design D4), named for assistive technology. It takes no press.
	 */
	private drawLocks(c: Camera): void {
		const locked = [...this.data.values(), ...this.frameData.values()].filter((s) => s.locked)
		const signature = `${locked
			.map((s) => `${s.id},${s.x},${s.y},${s.w},${s.h},${s.angle ?? 0}`)
			.join('|')}#${c.x},${c.y},${c.zoom}#${this.language}`
		if (signature === this.locksSignature) return
		this.locksSignature = signature
		const name = translate(this.language, 'lock.locked')
		this.lockLayer.replaceChildren(
			...locked.map((s) => {
				const corners = cornersOf({ ...s, angle: angleOf(s, this.definitions.get(s.kind)) })
				const right = Math.max(...corners.map((p) => p.x))
				const top = Math.min(...corners.map((p) => p.y))
				const x = (right - c.x) * c.zoom - LOCK_SIZE
				const y = (top - c.y) * c.zoom
				const node = svg('g', { transform: `translate(${x} ${y})` })
				node.setAttribute('data-testid', `lock-${s.id}`)
				node.setAttribute('role', 'img')
				node.setAttribute('aria-label', name)
				const title = svg('title')
				title.textContent = name
				const back = svg('rect', {
					width: LOCK_SIZE,
					height: LOCK_SIZE,
					rx: 3,
					fill: '#fff',
					'fill-opacity': 0.85,
				})
				const glyph = iconNode('ui-lock')
				node.append(title, back)
				if (glyph) {
					glyph.setAttribute('x', '2')
					glyph.setAttribute('y', '2')
					glyph.setAttribute('width', String(LOCK_SIZE - 4))
					glyph.setAttribute('height', String(LOCK_SIZE - 4))
					glyph.setAttribute('color', HANDLE_COLOR)
					node.append(glyph)
				}
				return node
			}),
		)
	}

	/**
	 * Turns the shadows of every drawn body on or off without rebuilding a shape: the filter is
	 * one attribute of an existing node (`shape-shadows`, design D4).
	 */
	private paintShadows(): void {
		for (const entry of this.drawn.values()) {
			for (const node of entry.node.querySelectorAll('[data-part="surface"]')) {
				if (this.shadows) node.setAttribute('filter', SHADOW_FILTER)
				else node.removeAttribute('filter')
			}
		}
	}

	/**
	 * The language of the tooltip and the accessible name of a badge: the badges are drawn again
	 * with the new names, and nothing else changes (spec `i18n`).
	 */
	setLanguage(language: Language): void {
		if (this.language === language) return
		this.language = language
		// The padlocks carry their name in the language of the window (change `shape-lock`).
		if (this.lastCamera) this.drawLocks(this.lastCamera)
		for (const [id, shape] of this.data) {
			const def = this.definitions.get(shape.kind)
			// A card draws its banner in the language of the window (`unfix-cards`, design D5).
			// A free shape and a connector carry the name of their kind (shapes-core,
			// connectors-model).
			if (
				def?.numbered ||
				def?.primitive.type === 'team' ||
				def?.layout ||
				def?.image ||
				def?.draw ||
				def?.primitive.type === 'connector'
			)
				this.redraw(id)
		}
	}

	/** The name of a badge: its tooltip and its accessible name. */
	private badgeName(number: number): string {
		const stage = this.stages.find((s) => s.number === number)
		const values = {
			n: String(number),
			name: stage ? translate(this.language, stage.nameKey as Key) : '',
		}
		const template = translate(this.language, stage ? 'badge.name' : 'badge.nameAbove')
		return template.replace(/\{(n|name)\}/g, (_, key: 'n' | 'name') => values[key])
	}

	/** The shape open for editing, or none. Its drawn text is hidden while the editor shows it. */
	setEditing(id: string | null): void {
		const before = this.editing
		this.editing = id
		for (const changed of [before, id]) this.redraw(changed)
	}

	/**
	 * The height the open shape needs to show its text, drawn at once while the user types, or
	 * `null` to draw the height of the document. The document only learns it when the edit mode is
	 * left.
	 */
	setGrowth(growth: { id: string; h: number } | null): void {
		const before = this.growth?.id ?? null
		this.growth = growth
		for (const changed of [before, growth?.id ?? null]) this.redraw(changed)
		this.drawOutlines(this.selection)
	}

	private redraw(id: string | null): void {
		const shape = id === null ? undefined : this.data.get(id)
		if (shape) this.drawShape(shape)
	}

	/** The height a shape is drawn with: the document's, or the one its open text needs. */
	private heightOf(id: string, h: number): number {
		if (this.growth?.id !== id) return h
		// An auto free text is drawn at the height its text needs, smaller or larger; a fitted
		// text, and a Post-it, only ever grow.
		return exactText(this.specOf(id)) ? this.growth.h : Math.max(h, this.growth.h)
	}

	/** The text part a shape is drawn and measured with, from the mode stored on the shape. */
	private specOf(id: string) {
		const shape = this.data.get(id)
		return textSpecFor(shape && this.definitions.get(shape.kind), shape, this.textSizes)
	}

	private drawShape(s: Shape): void {
		this.data.set(s.id, s)
		const def = this.definitions.get(s.kind)
		const angle = angleOf(s, def)
		let entry = this.drawn.get(s.id)
		if (!entry) {
			const node = svg('g', { 'data-shape-id': s.id, 'data-kind': s.kind })
			node.setAttribute('data-testid', `shape-${s.id}`)
			this.shapes.append(node)
			entry = { node, place: '', content: '' }
			this.drawn.set(s.id, entry)
		}
		const place = `${s.x},${s.y},${angle}`
		if (entry.place !== place) {
			entry.place = place
			entry.node.setAttribute('transform', placement({ ...s, angle }))
		}
		const h = this.heightOf(s.id, s.h)
		const hidden = this.editing === s.id
		// A Base under the threshold of its kind is a marker: a ring, a house inside and the name
		// below (spec `base-marker`, design D5).
		const marker = isMarker(def, s.w, h)
		// The fill the shape holds, read only by a kind that takes it from the shape: the four Bases
		// and the Post-it. Every other kind keeps the field and never draws it (postit-colors,
		// design D2; base-toolbar, design D5).
		const fill = def?.style.fillSource === 'kind' ? undefined : s.fill
		// The disc behind the pictogram: only a kind that has one carries a disc colour, white by
		// default (icon-discs, design D3).
		const iconFill = def?.icon ? (s.iconFill ?? DISC_FILL) : undefined
		// Every kind casts the one shadow under its body, with no condition on a fill: a Base with
		// no fill casts the shadow of its outline (`shape-shadows`, change `image-shadow-rotation`,
		// design D1). A later kind that draws no body says so in its row.
		const casts = def?.style.shadow === true
		const box = s.textBox ? `${s.textBox.x},${s.textBox.y},${s.textBox.w},${s.textBox.h}` : ''
		// A legend is drawn from the rows the core derives: they are part of what it looks like.
		const legend = def?.layout
			? `${JSON.stringify(this.legendRows)},${this.textSizes.legend ?? ''}`
			: ''
		if (def?.layout) this.legendIds.add(s.id)
		// An image is drawn from the blob URL of its asset: the URL is part of what it looks like.
		const picture =
			def?.image && s.asset !== undefined ? (this.imageSource?.(s.asset) ?? '') : undefined
		// The style fields of a free shape are part of what it looks like (shapes-core, design D4).
		const freeStyle = {
			stroke: s.stroke,
			strokeWidth: s.strokeWidth,
			dash: s.dash,
			radius: s.radius,
			noFill: s.noFill,
		}
		const styleKey = def?.draw
			? `${s.stroke ?? ''},${s.strokeWidth ?? ''},${s.dash ?? ''},${s.radius ?? ''},${s.noFill === true}`
			: ''
		// The route and the style of a connector are what it looks like (connectors-model, design
		// D12): a route changed by the settle of the core redraws it during a gesture.
		const line =
			def?.primitive.type === 'connector'
				? `${JSON.stringify(s.connector?.points ?? [])},${s.connector?.route ?? ''},${s.connector?.startHead ?? ''},${s.connector?.endHead ?? ''},${s.stroke ?? ''},${s.strokeWidth ?? ''},${s.dash ?? ''},${s.x},${s.y},${s.connector?.labelAt ?? ''},${this.labelEdit?.id === s.id ? `${this.labelEdit.w}x${this.labelEdit.h}` : ''}`
				: ''
		const content = `${line},${styleKey},${picture ?? ''},${s.asset ?? ''},${legend},${s.kind},${s.w},${h},${s.h},${s.text ?? ''},${hidden},${s.avatar?.face ?? ''},${s.avatar?.lead ?? false},${fill ?? ''},${s.textFit === true},${this.shadows},${iconFill ?? ''},${s.font ?? ''},${s.textColor ?? ''},${s.verticalAlign ?? ''},${box},${marker},${s.number ?? ''},${s.fontSize ?? documentFamilySize(this.textSizes, def, { w: s.w, h }) ?? ''},${this.language},${angle}`
		if (entry.content !== content) {
			entry.content = content
			entry.node.setAttribute('data-kind', s.kind)
			if (fill === undefined) entry.node.removeAttribute('data-fill')
			else entry.node.setAttribute('data-fill', fill)
			// The colour of the disc is written on the group, so that a test reads what is drawn
			// without sampling pixels and a colour change redraws the shape.
			if (iconFill === undefined) entry.node.removeAttribute('data-icon-fill')
			else entry.node.setAttribute('data-icon-fill', iconFill)
			// The mode is written on the group, so that a test reads the drawing and not a pixel.
			if (marker) entry.node.setAttribute('data-marker', 'true')
			else entry.node.removeAttribute('data-marker')
			// An avatar is a disc with a face; its group says which face and which role it draws, so
			// that a test reads what is drawn and not the pixels.
			const person = def?.avatar
			if (person) {
				entry.node.setAttribute('data-face', s.avatar?.face ?? person.defaultFace)
				entry.node.setAttribute('data-role', s.avatar?.lead ? 'lead' : 'member')
			}
			// The body of the shape, which casts its shadow (`shape-shadows`, design D2 of change
			// `image-shadow-rotation`, read through `bodyOf`): the fill and the figure (the ring of a
			// marker), the disc and the rings of an avatar, the picture of an image, the card of a
			// legend, the text of a kind whose figure paints nothing. The face of an avatar, the
			// pictogram, the label and the rows of a legend stay outside it, so that they never cast
			// a shadow of their own.
			let skin: SVGElement[] = []
			let above: SVGElement[] = []
			// A lifecycle badge: its number and its name are written on the group (a test reads the
			// drawing, not a pixel), and its name is also its tooltip and its accessible name.
			const numbered = def?.numbered === true
			const number = badgeNumber(s.number)
			const title: SVGElement[] = []
			if (numbered) {
				const name = this.badgeName(number)
				entry.node.setAttribute('data-number', String(number))
				entry.node.setAttribute('aria-label', name)
				const tip = svg('title')
				tip.textContent = name
				title.push(tip)
			} else if (def?.layout) {
				// The legend holds no text of its own: the name of its kind is its tooltip and its
				// accessible name, and the number of its rows is written for a test to read.
				const name = translate(this.language, def.nameKey as Key)
				entry.node.removeAttribute('data-number')
				entry.node.setAttribute('aria-label', name)
				entry.node.setAttribute('data-rows', String(this.legendRows.length))
				const tip = svg('title')
				tip.textContent = name
				title.push(tip)
			} else if (
				def?.primitive.type === 'team' ||
				def?.image ||
				def?.draw ||
				def?.primitive.type === 'connector'
			) {
				// A team stamp and an image have no text: the name of its kind is its tooltip and its
				// accessible name. A free shape and a connector are named the same way (spec `i18n`,
				// shapes-core, connectors-model).
				const name = translate(this.language, def.nameKey as Key)
				entry.node.removeAttribute('data-number')
				entry.node.setAttribute('aria-label', name)
				const tip = svg('title')
				tip.textContent = name
				title.push(tip)
			} else {
				entry.node.removeAttribute('data-number')
				entry.node.removeAttribute('aria-label')
			}
			if (!def?.layout) entry.node.removeAttribute('data-rows')
			// The asset an image shows is written on its group, so that a test reads what is drawn.
			if (def?.image && s.asset !== undefined) entry.node.setAttribute('data-asset', s.asset)
			else entry.node.removeAttribute('data-asset')
			if (def?.layout) {
				const layout: LegendLayout = def.layout
				const drawing = legendLayer({
					id: s.id,
					def,
					layout,
					definitions: this.definitions,
					stages: this.stages,
					rows: this.legendRows,
					w: s.w,
					h,
					tr: (key) => translate(this.language, key),
					nameSize: this.textSizes.legend ?? LEGEND_NAME_SIZE,
				})
				// The legend casts the shadow of its card; the header and the rows lie on it.
				skin = drawing.card
				above = drawing.rest
			} else if (def?.image) {
				// A kind with a banner (the card) holds a strip under its picture, in the language of
				// the window; the box is the picture plus the strip (`unfix-cards`, design D3 and D5).
				const ratio = def.image.strip
				const strip =
					ratio > 0
						? {
								height: (h * ratio) / (1 + ratio),
								text: translate(this.language, 'card.banner'),
							}
						: undefined
				skin = drawImage({ w: s.w, h }, picture || undefined, { strip })
			} else if (def?.primitive.type === 'connector') {
				// The open line of the route, from the box of the route (connectors-model, design D12).
				const path = svg('path', {
					...connectorAttributes(def, s),
					d: connectorPath(s.connector?.points ?? [], s, s.connector?.route),
				})
				path.setAttribute('data-part', 'line')
				// The arrowheads over the line, in its group, so that the export draws them too
				// (connector-style, design D5); their vertices in document units for a test to read.
				const heads = connectorHeads(def, s).map((h) => {
					const node = svg(h.tag, h.attrs)
					node.setAttribute('data-part', `head-${h.end}`)
					node.setAttribute('data-head', h.kind)
					node.setAttribute('data-points', h.points.map((p) => `${p.x},${p.y}`).join(' '))
					return node
				})
				// The label on the line and the cut of the line and its heads behind it
				// (connector-label, design D7): a mask of the group, never a filled rectangle.
				const cut = this.labelCutOf(s)
				const mask = cut ? this.cutMask(s, cut) : undefined
				if (mask) for (const node of [path, ...heads]) node.setAttribute('mask', `url(#${mask.id})`)
				skin = [...(mask ? [mask] : []), path, ...heads, ...this.labelNodes(s, cut, hidden)]
			} else if (person) {
				const nodes = avatarLayer(person, s.avatar, s.w, h)
				skin = nodes.filter((n) => n.getAttribute('data-part') !== 'face')
				above = nodes.filter((n) => n.getAttribute('data-part') === 'face')
			} else {
				const baseFill = def?.style.fillSource === 'shape' ? fill : undefined
				skin = [
					...(baseFill === undefined ? [] : fillLayer(def, s.w, h, baseFill)),
					...figure(
						def,
						s.w,
						h,
						false,
						1,
						fill,
						numbered ? { number, stages: this.stages } : undefined,
						{},
						def?.draw ? freeStyle : {},
					),
				]
			}
			// A kind whose figure paints nothing (the free text) casts the shadow of its text: its
			// text is its body (design D2 and D5).
			const text = this.textNodes(s, h, hidden)
			const ownText = def !== undefined && bodyOf(def, marker) === 'text'
			if (ownText) skin = [...skin, ...text]
			const children: SVGElement[] = []
			if (casts) {
				const group = svg('g')
				group.setAttribute('data-part', 'surface')
				if (this.shadows) group.setAttribute('filter', SHADOW_FILTER)
				// A turned shape casts its shadow from a group turned back, so that the light does
				// not move with it (design D3).
				const turn = shadowTransforms(angle)
				if (turn) {
					group.setAttribute('transform', turn.outer)
					const body = svg('g', { transform: turn.inner })
					body.append(...skin)
					group.append(body)
				} else {
					group.append(...skin)
				}
				children.push(group)
			} else {
				children.push(...skin)
			}
			entry.node.replaceChildren(
				...title,
				...children,
				...above,
				...(marker ? markerLayer(def, s.w, h, iconFill) : iconLayer(def, s.w, h, iconFill)),
				...(ownText ? [] : text),
			)
		}
	}

	/**
	 * The text of a shape that carries text, drawn in a `foreignObject` the size of its text area
	 * (the box less the insets of the kind, so that it avoids the pictogram). The font size is the
	 * largest that fits the area (derived here, never stored) and is set in document units, so that
	 * it is the same at every zoom. The element takes no pointer event: the shape is hit as a whole.
	 * An empty label draws nothing; an empty post-it keeps its empty text.
	 */
	private textNodes(s: Shape, h: number, hidden: boolean): SVGElement[] {
		const spec = textSpecFor(this.definitions.get(s.kind), s, this.textSizes)
		if (!spec) return []
		// The label of a connector is drawn with its line (`labelNodes`).
		if (spec.placement.type === 'onLine') return []
		const text = s.text ?? ''
		if (text === '' && !spec.grow) return []
		const area = textArea(spec, s.w, h, this.storedBox(s))
		const stack = fontStack(s.font)
		const size = this.layout.fit(spec, text, area.w, area.h, stack)
		const object = svg('foreignObject', {
			'data-part': 'label',
			x: area.x,
			y: area.y,
			width: area.w,
			height: area.h,
			style: 'overflow: visible; pointer-events: none',
		})
		const div = document.createElementNS(XHTML_NS, 'div') as HTMLDivElement
		div.className = 'rich-text'
		div.setAttribute('data-testid', `text-${s.id}`)
		div.setAttribute('data-fontsize', String(size))
		// The font and the text colour are written on the element, so that a test reads what is
		// drawn and a change redraws it (spec `text-style`, design D4). The system font is not
		// written inline: the rule of `.rich-text` gives the same stack the measure uses.
		div.setAttribute('data-font', s.font ?? '')
		const color = s.textColor ?? spec.color
		div.setAttribute('data-text-color', color)
		// A label is cut at the edge of its area: the box is the area and nothing overflows it. A
		// plain name (below its shape) is one line with the alignment of its kind, as the editor.
		// At an imposed size nothing is cut: the text is drawn beyond its box, and a plain name is
		// centred on it, beyond both of its sides (change `text-size`, design D5).
		const clip = spec.grow || spec.imposed ? '' : ';overflow:hidden'
		const centred =
			spec.imposed && spec.align === 'center'
				? ';display:flex;flex-direction:column;align-items:center'
				: ''
		const line = spec.plain ? `;white-space:nowrap;text-align:${spec.align}${centred}` : ''
		const family = fontFamily(s.font)
		const face = family === undefined ? '' : `;font-family:${stack}`
		// The block of lines sits at the top, the middle or the bottom of the area: the choice of
		// the shape, or the default of the kind, moves the top padding (spec `text-box`, design D3).
		const align = effectiveVerticalAlign(spec, s.verticalAlign)
		const top = this.layout.paddingTop(spec, text, area, stack, align)
		// A padding is never negative: a block that overflows above its frame is moved up by a
		// margin instead (change `text-size`, design D5).
		const shift = top < 0 ? `;margin-top:${top}px` : ''
		div.style.cssText = `box-sizing:border-box;width:${area.w}px;height:${area.h}px;padding:${Math.max(0, top)}px ${spec.padding}px ${spec.padding}px${shift};font-size:${size}px;color:${color}${face}${clip}${line}${hidden ? ';visibility:hidden' : ''}`
		div.innerHTML = text === '' ? '<p><br></p>' : this.layout.htmlOf(text)
		object.append(div)
		return [object]
	}

	/**
	 * The field and the cut of the label of a connector, in document units (connector-label, design
	 * D7): the measured field of its text centred on the point of its fraction, or the box of the
	 * open editor while the label is open; null for a connector with no label.
	 */
	private labelCutOf(s: Shape): LabelCut | null {
		const def = this.definitions.get(s.kind)
		const spec = textSpecFor(def, s, this.textSizes)
		const c = s.connector
		if (!def || !spec || spec.placement.type !== 'onLine' || !c || !this.labelPoint) return null
		const text = s.text ?? ''
		const open = this.labelEdit?.id === s.id ? this.labelEdit : null
		let extent: { w: number; h: number } | null = open
		if (!extent && text !== '') {
			const measured = this.layout.label(spec, text, fontStack(s.font))
			extent = { w: measured.width, h: measured.height }
		}
		if (!extent) return null
		const width = s.strokeWidth ?? def.style.strokeWidth
		// The heads reach at most 6 widths beyond the route, and the stroke half a width.
		const reach = 7 * width + 1
		return labelCut(this.labelPoint(c), extent, { x: s.x, y: s.y, w: s.w, h: s.h }, reach)
	}

	/**
	 * The mask that cuts the line and the heads of a connector behind its label: white over the
	 * route and its heads, black over the field grown by 4 units, in the coordinates of the group.
	 * It lives in the group, so that an export that copies the group keeps it.
	 */
	private cutMask(s: Shape, cut: LabelCut): SVGElement {
		const rel = (b: { x: number; y: number; w: number; h: number }) => ({
			x: b.x - s.x,
			y: b.y - s.y,
			width: b.w,
			height: b.h,
		})
		const mask = svg('mask', { id: `cut-${s.id}`, maskUnits: 'userSpaceOnUse', ...rel(cut.outer) })
		mask.setAttribute('data-part', 'cut')
		mask.setAttribute('data-hole', `${cut.hole.x},${cut.hole.y},${cut.hole.w},${cut.hole.h}`)
		mask.append(
			svg('rect', { ...rel(cut.outer), fill: '#fff' }),
			svg('rect', { ...rel(cut.hole), fill: '#000' }),
		)
		return mask
	}

	/**
	 * The label of a connector in a `foreignObject` the size of its field, centred on its point,
	 * horizontal, at the fixed size of its kind, with no fill and no outline; not drawn while it is
	 * open. The element takes no pointer event: the core hits the field.
	 */
	private labelNodes(s: Shape, cut: LabelCut | null, hidden: boolean): SVGElement[] {
		const spec = textSpecFor(this.definitions.get(s.kind), s, this.textSizes)
		const text = s.text ?? ''
		if (!spec || !cut || text === '' || this.labelEdit?.id === s.id) return []
		const field = cut.field
		const object = svg('foreignObject', {
			'data-part': 'label',
			x: field.x - s.x,
			y: field.y - s.y,
			width: field.w,
			height: field.h,
			style: 'overflow: visible; pointer-events: none',
		})
		const div = document.createElementNS(XHTML_NS, 'div') as HTMLDivElement
		div.className = 'rich-text'
		div.setAttribute('data-testid', `text-${s.id}`)
		div.setAttribute('data-fontsize', String(spec.maxFont))
		div.setAttribute('data-font', s.font ?? '')
		const color = s.textColor ?? spec.color
		div.setAttribute('data-text-color', color)
		const face = fontFamily(s.font) === undefined ? '' : `;font-family:${fontStack(s.font)}`
		// Laid out in the maximum width, as the measure did, and shifted so that the widest line
		// starts at the left edge of the field: the lines break and sit where they were measured.
		const laid = this.layout.label(spec, text, fontStack(s.font))
		div.style.cssText = `box-sizing:border-box;width:${laid.max}px;margin-left:${-laid.left}px;padding:0;font-size:${spec.maxFont}px;color:${color}${face}${hidden ? ';visibility:hidden' : ''}`
		div.innerHTML = this.layout.htmlOf(text)
		object.append(div)
		return [object]
	}

	/**
	 * The text box a drawn shape carries, which the page draws its text in: a marker ignores the
	 * one it holds, so that its name stays below the ring and the four numbers wait for the Base
	 * (spec `base-marker`, `text-box`).
	 */
	private storedBox(s: Shape): StoredBox | undefined {
		return isMarker(this.definitions.get(s.kind), s.w, s.h) ? undefined : s.textBox
	}

	/**
	 * The shapes as the export reads them (spec `export`, design D1 and D2): in paint order, the
	 * box of what each group draws in document coordinates (a turned shape by its turned outline,
	 * the pictogram that overhangs and the text area included), and whether it casts the shadow.
	 * Nothing is drawn here and nothing of the interface (selection, handles, guides, editor) is
	 * in the shapes layer: the export reads the board's own drawing and has none of its own.
	 */
	exportParts(): ExportPart[] {
		const parts: ExportPart[] = []
		for (const node of this.shapes.children) {
			if (!(node instanceof SVGGElement)) continue
			const id = node.getAttribute('data-shape-id')
			const shape = id === null ? undefined : this.data.get(id)
			if (id === null || !shape) continue
			const angle = angleOf(shape, this.definitions.get(shape.kind))
			const local = localBox(node)
			const origin = { x: shape.x, y: shape.y, w: 0, h: 0, angle }
			const corners = [
				[local.x, local.y],
				[local.x + local.width, local.y],
				[local.x + local.width, local.y + local.height],
				[local.x, local.y + local.height],
			].map(([u, v]) => turnedPoint(origin, { x: u ?? 0, y: v ?? 0 }))
			const def = this.definitions.get(shape.kind)
			const connector = def?.primitive.type === 'connector'
			// A connector is measured by its route, not by its group, which holds its label: the
			// label is a part of its own, and the heads reach beyond the route (connector-label).
			const xs = connector ? [shape.x, shape.x + shape.w] : corners.map((c) => c.x)
			const ys = connector ? [shape.y, shape.y + shape.h] : corners.map((c) => c.y)
			// A connector draws its line half its width beyond its route (connectors-model, spec
			// `export`): the box of the file holds the whole line.
			const half = connector && def ? (shape.strokeWidth ?? def.style.strokeWidth) / 2 : 0
			const left = Math.min(...xs) - half
			const top = Math.min(...ys) - half
			const label = connector ? this.labelCutOf(shape)?.field : undefined
			parts.push({
				id,
				node,
				rect: {
					x: left,
					y: top,
					w: Math.max(...xs) + half - left,
					h: Math.max(...ys) + half - top,
				},
				origin: { x: shape.x, y: shape.y },
				angle,
				shadow: node.querySelector('[data-part="surface"][filter]') !== null,
				...(def?.primitive.type === 'connector'
					? { line: shape.strokeWidth ?? def.style.strokeWidth }
					: {}),
				...(label ? { label } : {}),
			})
		}
		return parts
	}

	/** A copy of the shadow filter the groups of an export refer to. */
	exportShadowFilter(): SVGElement | undefined {
		return this.shadowFilter?.cloneNode(true) as SVGElement | undefined
	}

	/** The last data of a drawn shape. */
	dataOf(id: string): Shape | undefined {
		return this.data.get(id)
	}

	/** The text string of a drawn shape, or the empty string. */
	textOf(id: string): string {
		return this.data.get(id)?.text ?? ''
	}

	/** The font size of a text in a box of a kind that carries text, computed afresh (for the test hook). */
	fitFor(
		kind: string,
		text: string,
		w: number,
		h: number,
		fitted = false,
		font?: string,
		box?: StoredBox,
	): number | undefined {
		const spec = textSpecOf(this.definitions.get(kind), fitted)
		if (!spec) return undefined
		const area = textArea(spec, w, h, box)
		return this.layout.fitNow(spec, text, area.w, area.h, fontStack(font))
	}

	/**
	 * The height that the text of a drawn shape needs at the smallest font size in a box of the
	 * given width, or `undefined` for a shape whose text does not grow it (a label is cut at the
	 * edge of its area and never changes the shape). The page hands it to the core as data
	 * (`TextMeasured`), because the core has no layout. In the auto mode it is the height at the
	 * fixed font, so the core can set the height exactly.
	 */
	neededHeight(id: string, width: number): number | undefined {
		const spec = this.specOf(id)
		const shape = this.data.get(id)
		return shape && spec?.grow
			? this.layout.needed(spec, shape.text ?? '', width, fontStack(shape.font))
			: undefined
	}

	/**
	 * The size the paragraphs of the text of a drawn shape are drawn at: its imposed size, the
	 * fixed size of its kind, or the size its text is fitted to (the placeholder of the text size
	 * control, change `text-size`, design D7). `undefined` for a shape whose kind carries no text.
	 */
	textSizeOf(id: string): number | undefined {
		const s = this.data.get(id)
		const spec = this.specOf(id)
		if (!s || !spec) return undefined
		if (spec.minFont === spec.maxFont || spec.placement.type === 'onLine') return spec.maxFont
		const area = textArea(spec, s.w, this.heightOf(id, s.h), this.storedBox(s))
		return this.layout.fit(spec, s.text ?? '', area.w, area.h, fontStack(s.font))
	}

	/**
	 * The height the text of a drawn shape needs in a box of the given width at a text size
	 * (`undefined` is the size of its kind), or `undefined` for a shape whose text does not grow
	 * it: what the text size control hands to the core (change `text-size`, design D6).
	 */
	neededHeightAt(id: string, width: number, size: number | undefined): number | undefined {
		const shape = this.data.get(id)
		if (!shape) return undefined
		const spec = textSpecFor(
			this.definitions.get(shape.kind),
			{ ...shape, fontSize: size },
			this.textSizes,
		)
		return spec?.grow
			? this.layout.needed(spec, shape.text ?? '', width, fontStack(shape.font))
			: undefined
	}

	/**
	 * The height the text of a shape of the document needs at the text sizes `textSizes`, drawn
	 * or not (a shape of another page), or `undefined` for a shape whose text does not grow it:
	 * what the Apply of the text sizes hands to the core (change `text-size-defaults`, design D6).
	 */
	neededHeightWith(shape: Shape, textSizes: TextSizes): number | undefined {
		const spec = textSpecFor(this.definitions.get(shape.kind), shape, textSizes)
		return spec?.grow
			? this.layout.needed(spec, shape.text ?? '', shape.w, fontStack(shape.font))
			: undefined
	}

	/**
	 * The height that a text needs in a shape of this kind that does not exist yet, at the fixed
	 * font of its auto mode: the measure of a pasted text, which the core stores as the height of
	 * the new free text (spec `clipboard`, "Pasting what this application did not copy"). The
	 * width is the one of the kind. `undefined` for a kind whose text does not grow its shape.
	 */
	neededHeightFor(kind: string, text: string): number | undefined {
		const def = this.definitions.get(kind)
		const spec = def && textSpecFor(def, { ...def.defaultSize }, this.textSizes)
		return def && spec?.grow ? this.layout.needed(spec, text, def.defaultSize.w) : undefined
	}

	/**
	 * The rectangle the core is told about the drawn text of a shape (`text-box-autofit`, design
	 * D3): the used rectangle of a label that carries no text box, the natural extent of a name,
	 * nothing else. The page hands it to the core as data (`TextExtent`), because the core has no
	 * layout.
	 */
	extentOf(id: string): { text: string; width: number; height: number } | undefined {
		const shape = this.data.get(id)
		const spec = this.specOf(id)
		if (!shape?.text || !spec) return undefined
		const extent = this.layout.extentOf(
			spec,
			shape.text,
			shape.w,
			this.heightOf(id, shape.h),
			fontStack(shape.font),
			this.storedBox(shape),
		)
		return extent && { text: shape.text, ...extent }
	}

	private drawOutlines(selection: Outline[]): void {
		this.selection = selection
		const keep = new Set(selection.map((o) => o.id))
		for (const [id, entry] of this.outlines) {
			if (keep.has(id)) continue
			entry.node.remove()
			this.outlines.delete(id)
		}
		for (const outline of selection) {
			const o = { ...outline, h: this.heightOf(outline.id, outline.h) }
			const signature = `${o.kind},${o.x},${o.y},${o.w},${o.h},${o.angle}`
			let entry = this.outlines.get(o.id)
			if (!entry) {
				const node = svg('g', { 'data-outline-for': o.id })
				node.setAttribute('data-testid', `selection-${o.id}`)
				this.overlay.append(node)
				entry = { node, signature: '' }
				this.outlines.set(o.id, entry)
			}
			if (entry.signature === signature) continue
			entry.signature = signature
			entry.node.setAttribute('transform', placement(o))
			entry.node.replaceChildren(...figure(this.definitions.get(o.kind), o.w, o.h, true))
		}
	}

	/**
	 * One dashed box per selected group, outermost or descended inner, in screen pixels so that
	 * the stroke and the dashes keep their size at every zoom (`groups`, design D7). The core
	 * gives the boxes: the scene knows nothing of what a group is.
	 */
	private drawGroupOutlines(outlines: GroupOutline[], c: Camera): void {
		const signature = `${outlines
			.map((o) => `${o.id},${o.x},${o.y},${o.w},${o.h}`)
			.join('|')}#${c.x},${c.y},${c.zoom}`
		if (signature === this.groupOutlinesSignature) return
		this.groupOutlinesSignature = signature
		this.groupOutlines.replaceChildren(
			...outlines.map((o) => {
				const node = svg('rect', {
					x: (o.x - c.x) * c.zoom,
					y: (o.y - c.y) * c.zoom,
					width: o.w * c.zoom,
					height: o.h * c.zoom,
					fill: 'none',
					stroke: HANDLE_COLOR,
					'stroke-width': 1,
					'stroke-dasharray': '6 4',
				})
				node.setAttribute('data-testid', `group-outline-${o.id}`)
				return node
			}),
		)
	}

	/**
	 * The eight handles of the selected shape, when the core says they are offered. Each one is a
	 * small square with a larger transparent zone around it that shows the resize cursor; which
	 * handle a press hits is decided by the core.
	 */
	private drawHandles(delta: Delta): void {
		const o = delta.handles ? delta.selection[0] : undefined
		const c = delta.camera
		const rotate = delta.rotate
		const signature = o
			? `${o.id},${o.x},${o.y},${o.w},${o.h},${o.angle},${c.x},${c.y},${c.zoom},${rotate ? `${rotate.x},${rotate.y}` : ''}`
			: ''
		if (signature === this.handlesSignature) return
		this.handlesSignature = signature
		if (!o) {
			this.handles.replaceChildren()
			return
		}
		// A kind that shows its corners only (the frame) draws no handle on its edges (frames, D8).
		const cornersOnly = this.definitions.get(o.kind)?.resize?.cornersOnly === true
		const shown = cornersOnly ? HANDLES.filter((h) => h.name.length === 2) : HANDLES
		const nodes: SVGGElement[] = shown.map(({ name, col, row, cursor }) => {
			// The handles sit on the corners and the edge middles of the shape in its own frame, so
			// that they follow a turned outline (spec `shape-resize`).
			const at = turnedPoint(o, { x: o.w * col, y: o.h * row })
			const x = (at.x - c.x) * c.zoom
			const y = (at.y - c.y) * c.zoom
			const node = svg('g', { transform: `translate(${x} ${y})`, style: `cursor: ${cursor}` })
			const zone = svg('rect', {
				x: -HANDLE_ZONE / 2,
				y: -HANDLE_ZONE / 2,
				width: HANDLE_ZONE,
				height: HANDLE_ZONE,
				fill: 'transparent',
			})
			zone.setAttribute('data-testid', `handle-hit-${name}`)
			// A blue square with a white center: no stroke, so that every engine reports 8 pixels.
			const square = svg('rect', {
				x: -HANDLE_SIZE / 2,
				y: -HANDLE_SIZE / 2,
				width: HANDLE_SIZE,
				height: HANDLE_SIZE,
				fill: HANDLE_COLOR,
				'pointer-events': 'none',
			})
			square.setAttribute('data-testid', `handle-${name}`)
			const center = svg('rect', {
				x: -HANDLE_SIZE / 2 + 1.5,
				y: -HANDLE_SIZE / 2 + 1.5,
				width: HANDLE_SIZE - 3,
				height: HANDLE_SIZE - 3,
				fill: '#fff',
				'pointer-events': 'none',
			})
			node.append(zone, square, center)
			return node
		})
		if (rotate) nodes.push(this.rotationHandle(o, rotate, c))
		this.handles.replaceChildren(...nodes)
	}

	/**
	 * A handle on each end of every selected connector (spec `connectors`, design D12): a disc of
	 * screen pixels at the first and the last point of its route, in place of the box outline and
	 * the handles of a shape. In this change a press on it is a press on the line, which the core
	 * decides: the disc takes no pointer event.
	 */
	private drawEndHandles(delta: Delta): void {
		const c = delta.camera
		const ends: { id: string; end: 'from' | 'to'; x: number; y: number }[] = []
		// Hidden while a text is open and while a gesture runs (the slide of a label), as the style
		// bar is (connector-label, design D13).
		for (const o of delta.editing || delta.dragging ? [] : delta.selection) {
			const points = this.data.get(o.id)?.connector?.points ?? []
			const first = points[0]
			const last = points[points.length - 1]
			if (!first || !last) continue
			ends.push({ id: o.id, end: 'from', x: first[0], y: first[1] })
			ends.push({ id: o.id, end: 'to', x: last[0], y: last[1] })
		}
		const path = delta.pathHandles
		const pathSignature = path
			? `${path.knots.map((k) => `${k.x},${k.y}`).join(';')}/${path.controls.map((h) => `${h.x},${h.y},${h.knotX},${h.knotY}`).join(';')}/${path.segments.map((g) => `${g.x},${g.y},${g.horizontal}`).join(';')}`
			: ''
		const signature = `${ends.map((e) => `${e.id},${e.end},${e.x},${e.y}`).join('|')}#${pathSignature}#${c.x},${c.y},${c.zoom}`
		if (signature === this.endHandlesSignature) return
		this.endHandlesSignature = signature
		this.endHandles.replaceChildren(
			...(path ? this.pathHandleNodes(path, c) : []),
			...ends.map((e) => {
				const node = svg('circle', {
					cx: (e.x - c.x) * c.zoom,
					cy: (e.y - c.y) * c.zoom,
					r: END_HANDLE_RADIUS,
					fill: '#fff',
					stroke: HANDLE_COLOR,
					'stroke-width': 2,
				})
				node.setAttribute('data-part', 'end-handle')
				node.setAttribute('data-end', e.end)
				node.setAttribute('data-shape', e.id)
				return node
			}),
		)
	}

	/**
	 * The path handles of the only selected curve connector (change `edit-bezier-connectors`,
	 * design D4), in screen pixels under the end handles: a thin arm from each control handle to
	 * its knot or end, a blue disc per control handle and a white square with a blue outline per
	 * interior knot. Each carries its index in the route and its document point as data; the press
	 * on them goes to the core, which decides.
	 */
	private pathHandleNodes(path: PathHandles, c: Camera): SVGElement[] {
		const sx = (x: number) => (x - c.x) * c.zoom
		const sy = (y: number) => (y - c.y) * c.zoom
		const tag = (node: SVGElement, part: string, index: number, x: number, y: number) => {
			node.setAttribute('data-part', part)
			node.setAttribute('data-index', String(index))
			node.setAttribute('data-x', String(x))
			node.setAttribute('data-y', String(y))
			return node
		}
		const arms = path.controls.map((h) =>
			tag(
				svg('line', {
					x1: sx(h.x),
					y1: sy(h.y),
					x2: sx(h.knotX),
					y2: sy(h.knotY),
					stroke: HANDLE_COLOR,
					'stroke-width': 1,
				}),
				'path-arm',
				h.index,
				h.x,
				h.y,
			),
		)
		const controls = path.controls.map((h) =>
			tag(
				svg('circle', {
					cx: sx(h.x),
					cy: sy(h.y),
					r: PATH_CONTROL_RADIUS,
					fill: HANDLE_COLOR,
					stroke: '#fff',
					'stroke-width': 1,
				}),
				'path-control',
				h.index,
				h.x,
				h.y,
			),
		)
		const knots = path.knots.map((k) =>
			tag(
				svg('rect', {
					x: sx(k.x) - PATH_KNOT_SIZE / 2,
					y: sy(k.y) - PATH_KNOT_SIZE / 2,
					width: PATH_KNOT_SIZE,
					height: PATH_KNOT_SIZE,
					fill: '#fff',
					stroke: HANDLE_COLOR,
					'stroke-width': 1.5,
				}),
				'path-knot',
				k.index,
				k.x,
				k.y,
			),
		)
		// A bar along each segment of a right-angle connector, blue with a white outline.
		const segments = path.segments.map((g) => {
			const [w, h] = g.horizontal
				? [PATH_SEGMENT_LENGTH, PATH_SEGMENT_THICKNESS]
				: [PATH_SEGMENT_THICKNESS, PATH_SEGMENT_LENGTH]
			return tag(
				svg('rect', {
					x: sx(g.x) - w / 2,
					y: sy(g.y) - h / 2,
					width: w,
					height: h,
					fill: HANDLE_COLOR,
					stroke: '#fff',
					'stroke-width': 1,
				}),
				'path-segment',
				g.index,
				g.x,
				g.y,
			)
		})
		return [...arms, ...controls, ...segments, ...knots]
	}

	/**
	 * The connection handles the core lists (connectors-draw, design D7): a blue disc with a white
	 * ring per handle, in screen pixels, carrying its shape, its anchor and its document point as
	 * data. A transparent hit circle shows the crosshair cursor; the press itself goes to the core
	 * through the pointer listener of the board, which decides. Hidden from screen readers.
	 */
	private drawConnectionHandles(delta: Delta): void {
		const c = delta.camera
		const handles = delta.connectionHandles
		const signature = `${handles.map((h) => `${h.id},${h.anchor},${h.x},${h.y}`).join('|')}#${c.x},${c.y},${c.zoom}`
		if (signature === this.connectionHandlesSignature) return
		this.connectionHandlesSignature = signature
		this.connectionHandles.replaceChildren(
			...handles.map((h) => {
				const cx = (h.x - c.x) * c.zoom
				const cy = (h.y - c.y) * c.zoom
				const node = svg('g', { style: 'cursor: crosshair' })
				const zone = svg('circle', { cx, cy, r: CONNECT_HANDLE_HIT, fill: 'transparent' })
				const disc = svg('circle', {
					cx,
					cy,
					r: CONNECT_HANDLE_RADIUS,
					fill: HANDLE_COLOR,
					stroke: '#fff',
					'stroke-width': CONNECT_HANDLE_RING,
					'pointer-events': 'none',
				})
				disc.setAttribute('data-part', 'connection-handle')
				disc.setAttribute('data-shape', h.id)
				disc.setAttribute('data-anchor', h.anchor)
				disc.setAttribute('data-x', String(h.x))
				disc.setAttribute('data-y', String(h.y))
				node.append(zone, disc)
				return node
			}),
		)
	}

	/**
	 * The rotation handle of the only selected note (spec `rotation`, design D4): a light green disc
	 * with a white ring and a circular arrow, at the centre the core computed, in screen pixels. It
	 * carries its document coordinates and its colour as data, so a test reads the drawing and
	 * never a pixel. A drawing, not a control: it is hidden from a screen reader and has no label.
	 */
	private rotationHandle(o: Outline, at: { x: number; y: number }, c: Camera): SVGGElement {
		const x = (at.x - c.x) * c.zoom
		const y = (at.y - c.y) * c.zoom
		const node = svg('g', { transform: `translate(${x} ${y})`, style: 'cursor: grab' })
		node.setAttribute('data-testid', 'rotate-handle')
		node.setAttribute('data-x', String(at.x))
		node.setAttribute('data-y', String(at.y))
		node.setAttribute('data-fill', ROTATE_COLOR)
		node.setAttribute('data-shape', o.id)
		node.setAttribute('aria-hidden', 'true')
		node.append(
			svg('circle', {
				r: ROTATE_RADIUS,
				fill: ROTATE_COLOR,
				stroke: ROTATE_RING_COLOR,
				'stroke-width': ROTATE_RING,
			}),
		)
		// A circular arrow: an arc of three quarters of the circle and a head at its end.
		const r = ROTATE_ARROW_RADIUS
		const arrow = svg('path', {
			d: `M ${r} 0 A ${r} ${r} 0 1 1 0 ${-r}`,
			fill: 'none',
			stroke: ROTATE_ARROW_COLOR,
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		})
		arrow.setAttribute('data-part', 'rotate-arrow')
		const head = svg('path', {
			d: `M 0 ${-r} l ${-ROTATE_ARROW_HEAD} ${-ROTATE_ARROW_HEAD} l ${ROTATE_ARROW_HEAD * 1.6} 0 z`,
			fill: ROTATE_ARROW_COLOR,
		})
		head.setAttribute('data-part', 'rotate-head')
		node.append(arrow, head)
		return node
	}

	/**
	 * The outline of the selected text box and its eight handles (`text-box`, design D4 and D5): a
	 * rectangle in the accent colour, in screen pixels so that its stroke and handles keep their
	 * size at every zoom, with the four numbers of the document on the group so that a test reads
	 * them without a pixel. The core gives the box — the stored one, or the tight box of an auto
	 * label — so a box that follows its text is redrawn. The handles are hidden while a drag of the
	 * box runs, so that its outline follows the pointer alone.
	 */
	private drawTextBox(delta: Delta): void {
		const view = delta.textBox
		const shape = view ? this.data.get(view.id) : undefined
		if (!view || !shape) {
			if (this.textBoxSignature !== '') {
				this.textBoxSignature = ''
				this.textBoxLayer.replaceChildren()
			}
			return
		}
		const x = shape.x + view.x
		const y = shape.y + view.y
		const c = delta.camera
		const signature = `${view.id},${x},${y},${view.w},${view.h},${c.x},${c.y},${c.zoom},${delta.dragging}`
		if (signature === this.textBoxSignature) return
		this.textBoxSignature = signature
		const left = (x - c.x) * c.zoom
		const top = (y - c.y) * c.zoom
		const group = svg('g')
		group.setAttribute('data-text-box', '')
		group.setAttribute('data-testid', 'text-box')
		group.setAttribute('data-x', String(x))
		group.setAttribute('data-y', String(y))
		group.setAttribute('data-w', String(view.w))
		group.setAttribute('data-h', String(view.h))
		const outline = svg('rect', {
			x: left,
			y: top,
			width: view.w * c.zoom,
			height: view.h * c.zoom,
			fill: 'none',
			stroke: HANDLE_COLOR,
			'stroke-width': 1,
		})
		outline.setAttribute('data-part', 'outline')
		group.append(outline)
		if (!delta.dragging) {
			for (const { name, col, row, cursor } of HANDLES) {
				const hx = left + view.w * c.zoom * col
				const hy = top + view.h * c.zoom * row
				const node = svg('g', { transform: `translate(${hx} ${hy})`, style: `cursor: ${cursor}` })
				const zone = svg('rect', {
					x: -TEXT_HANDLE_ZONE / 2,
					y: -TEXT_HANDLE_ZONE / 2,
					width: TEXT_HANDLE_ZONE,
					height: TEXT_HANDLE_ZONE,
					fill: 'transparent',
				})
				zone.setAttribute('data-testid', `text-box-handle-hit-${name}`)
				const square = svg('rect', {
					x: -HANDLE_SIZE / 2,
					y: -HANDLE_SIZE / 2,
					width: HANDLE_SIZE,
					height: HANDLE_SIZE,
					fill: HANDLE_COLOR,
					'pointer-events': 'none',
				})
				square.setAttribute('data-testid', `text-box-handle-${name}`)
				const center = svg('rect', {
					x: -HANDLE_SIZE / 2 + 1.5,
					y: -HANDLE_SIZE / 2 + 1.5,
					width: HANDLE_SIZE - 3,
					height: HANDLE_SIZE - 3,
					fill: '#fff',
					'pointer-events': 'none',
				})
				node.append(zone, square, center)
				group.append(node)
			}
		}
		this.textBoxLayer.replaceChildren(group)
	}

	/**
	 * The rectangle or lasso the core says is being drawn, converted from document to screen
	 * coordinates so that its stroke keeps its width at every zoom. The lasso is a polygon, which
	 * the browser closes with a line back to the first point. A region that adds to the selection
	 * carries its "+" next to the pointer, in the same screen-space group (`board-interaction`,
	 * design D5).
	 */
	private drawBrush(brush: Brush | undefined, c: Camera): void {
		const screen = (x: number, y: number) => `${(x - c.x) * c.zoom},${(y - c.y) * c.zoom}`
		let signature = ''
		if (brush?.type === 'rect') signature = `r${brush.x},${brush.y},${brush.w},${brush.h}`
		else if (brush) signature = `l${brush.points.map((p) => `${p.x},${p.y}`).join(' ')}`
		if (brush) {
			signature += `|${brush.additive ? 'add' : 'replace'}@${screen(brush.tip.x, brush.tip.y)}`
		}
		if (signature) signature += `|${c.x},${c.y},${c.zoom}`
		if (signature === this.brushSignature) return
		this.brushSignature = signature
		if (!brush) {
			this.brush.replaceChildren()
			return
		}
		const look = { fill: BRUSH_FILL, stroke: HANDLE_COLOR, 'stroke-width': BRUSH_STROKE }
		const nodes: SVGElement[] = []
		if (brush.type === 'rect') {
			const node = svg('rect', {
				...look,
				x: (brush.x - c.x) * c.zoom,
				y: (brush.y - c.y) * c.zoom,
				width: brush.w * c.zoom,
				height: brush.h * c.zoom,
			})
			node.setAttribute('data-testid', 'brush-rectangle')
			nodes.push(node)
		} else {
			const node = svg('polygon', {
				...look,
				points: brush.points.map((p) => screen(p.x, p.y)).join(' '),
				'stroke-linejoin': 'round',
			})
			node.setAttribute('data-testid', 'brush-lasso')
			nodes.push(node)
		}
		if (brush.additive) {
			nodes.push(plusAt((brush.tip.x - c.x) * c.zoom, (brush.tip.y - c.y) * c.zoom))
		}
		this.brush.replaceChildren(...nodes)
	}

	/**
	 * The ghost of a dragged palette tile (change `palette-drag-drop`, design D4): the figure of its
	 * kind at the box the drop would give, drawn by the functions that draw its shape (the figure,
	 * the avatar, the disc and its pictogram), so that it cannot disagree with the shape. A kind
	 * whose figure paints nothing shows the dashed outline of its box.
	 */
	private drawGhost(ghost: DropGhost | undefined): void {
		const signature = ghost ? `${ghost.kind},${ghost.x},${ghost.y},${ghost.w},${ghost.h}` : ''
		if (signature === this.ghostSignature) return
		this.ghostSignature = signature
		if (!ghost) {
			this.ghostLayer.replaceChildren()
			return
		}
		const def = this.definitions.get(ghost.kind)
		const { w, h } = ghost
		const group = svg('g', { transform: `translate(${ghost.x} ${ghost.y})` })
		group.setAttribute('data-kind', ghost.kind)
		const marker = isMarker(def, w, h)
		const iconFill = def?.icon ? DISC_FILL : undefined
		const drawing = def?.avatar
			? avatarLayer(def.avatar, undefined, w, h)
			: [
					...figure(
						def,
						w,
						h,
						false,
						1,
						undefined,
						def?.numbered ? { number: badgeNumber(undefined), stages: this.stages } : undefined,
					),
					...(marker ? markerLayer(def, w, h, iconFill) : iconLayer(def, w, h, iconFill)),
				]
		if (drawing.length === 0) {
			const outline = svg('rect', {
				width: w,
				height: h,
				fill: 'none',
				stroke: SELECTION_COLOR,
				'stroke-width': 1,
				'stroke-dasharray': '4 3',
				'vector-effect': 'non-scaling-stroke',
			})
			outline.setAttribute('data-part', 'body')
			drawing.push(outline)
		}
		group.append(...drawing)
		this.ghostLayer.replaceChildren(group)
	}

	/**
	 * The alignment guides and the size markers of a running gesture (`alignment-guides`, design
	 * D6). The lines carry their document coordinates as data attributes, so a test reads them and
	 * not a pixel. The layer is in camera space, so a pan or a zoom never rebuilds it: the cache
	 * only follows the lists of the delta.
	 */
	private drawGuides(lines: Guide[], sizes: SizeGuide[]): void {
		const signature = `${lines.map((g) => `${g.axis},${g.at},${g.from},${g.to}`).join('|')}#${sizes
			.map(
				(s) =>
					`${s.axis},${s.value},${s.boxes.map((b) => `${b.x},${b.y},${b.w},${b.h}`).join(';')}`,
			)
			.join('|')}`
		if (signature === this.guidesSignature) return
		this.guidesSignature = signature
		if (lines.length === 0 && sizes.length === 0) {
			this.guidesLayer.replaceChildren()
			return
		}
		const segment = (axis: string, at: number, from: number, to: number): SVGLineElement =>
			svg(
				'line',
				axis === 'vertical'
					? { x1: at, y1: from, x2: at, y2: to }
					: { x1: from, y1: at, x2: to, y2: at },
			)
		const look = {
			stroke: GUIDE_COLOR,
			'stroke-width': GUIDE_STROKE,
			'vector-effect': 'non-scaling-stroke',
		} as const
		const nodes: SVGElement[] = []
		lines.forEach((g, i) => {
			const node = segment(g.axis, g.at, g.from, g.to)
			for (const [name, value] of Object.entries(look)) node.setAttribute(name, String(value))
			node.setAttribute('data-testid', `guide-line-${i}`)
			node.setAttribute('data-axis', g.axis)
			node.setAttribute('data-at', String(g.at))
			node.setAttribute('data-from', String(g.from))
			node.setAttribute('data-to', String(g.to))
			nodes.push(node)
		})
		sizes.forEach((s, i) => {
			const group = svg('g')
			group.setAttribute('data-testid', `guide-size-${i}`)
			group.setAttribute('data-axis', s.axis)
			group.setAttribute('data-value', String(s.value))
			s.boxes.forEach((b, k) => {
				// A width runs along the top edge of the box, a height along its left edge; the
				// ticks turn away from the box (down, right).
				const vertical = s.axis === 'vertical'
				const at = vertical ? b.y : b.x
				const from = vertical ? b.x : b.y
				const to = vertical ? b.x + b.w : b.y + b.h
				const line = segment(s.axis, at, from, to)
				for (const [name, value] of Object.entries(look)) line.setAttribute(name, String(value))
				line.setAttribute('data-part', 'line')
				line.setAttribute('data-box', String(k))
				line.setAttribute('data-at', String(at))
				line.setAttribute('data-from', String(from))
				line.setAttribute('data-to', String(to))
				group.append(line)
				for (const end of [from, to]) {
					const tick = vertical
						? svg('line', { x1: end, y1: at, x2: end, y2: at + GUIDE_TICK })
						: svg('line', { x1: at, y1: end, x2: at + GUIDE_TICK, y2: end })
					for (const [name, value] of Object.entries(look)) tick.setAttribute(name, String(value))
					tick.setAttribute('data-part', 'tick')
					tick.setAttribute('data-box', String(k))
					group.append(tick)
				}
			})
			nodes.push(group)
		})
		this.guidesLayer.replaceChildren(...nodes)
	}

	/**
	 * The dot grid, from one pattern in screen space (design D2): its tile is the spacing at the
	 * current zoom, its dot keeps a radius of 1.2 screen pixels, and its offset puts a dot on every
	 * document multiple of 20 under the camera. A pan or a zoom only touches the tile and the two
	 * offsets; the layer is hidden when the setting is off or the spacing is under 8 pixels, and
	 * the magnet keeps working then.
	 */
	private drawGrid(grid: boolean, c: Camera, background: string): void {
		const tile = GRID_SIZE * c.zoom
		const visible = grid && tile >= GRID_MIN_SPACING
		const signature = `${grid},${c.x},${c.y},${c.zoom},${background}`
		if (signature === this.gridSignature) return
		this.gridSignature = signature
		this.gridLayer.setAttribute('display', visible ? 'inline' : 'none')
		if (!visible) return
		const half = tile / 2
		this.gridPattern.setAttribute('width', String(tile))
		this.gridPattern.setAttribute('height', String(tile))
		this.gridPattern.setAttribute(
			'patternTransform',
			`translate(${mod(-c.x * c.zoom - half, tile)} ${mod(-c.y * c.zoom - half, tile)})`,
		)
		this.gridDot.setAttribute('cx', String(half))
		this.gridDot.setAttribute('cy', String(half))
		this.gridDot.setAttribute('r', String(GRID_DOT_RADIUS))
		this.gridDot.setAttribute('fill', gridDotColor(background))
	}

	/**
	 * The drawn names of the frames that the core has not had measured yet, in screen pixels (spec
	 * `frames`, design D4): the page sends each one as a `NameExtent`. A name is measured again only
	 * when it changes, since its size does not follow the zoom.
	 */
	frameNameExtents(): { id: string; name: string; width: number; height: number }[] {
		const out: { id: string; name: string; width: number; height: number }[] = []
		for (const id of this.measuredNames.keys())
			if (!this.frameData.has(id)) this.measuredNames.delete(id)
		for (const node of this.frameLayer.querySelectorAll<SVGTextElement>(
			'[data-part="frame-name"]',
		)) {
			const id = node.parentElement?.getAttribute('data-shape') ?? ''
			const name = node.textContent ?? ''
			// A name is measured again when its text or its size changes.
			const measured = `${name}\u0000${node.style.fontSize}`
			if (!id || this.measuredNames.get(id) === measured) continue
			let box: { width: number; height: number }
			try {
				box = node.getBBox()
			} catch {
				continue
			}
			if (!(box.width > 0 && box.height > 0)) continue
			this.measuredNames.set(id, measured)
			out.push({ id, name, width: box.width, height: box.height })
		}
		return out
	}

	/** The last data of a frame of the page, or undefined for any other shape. */
	frameOf(id: string): Shape | undefined {
		return this.frameData.get(id)
	}

	/** The frames of the page, in paint order. */
	framesInOrder(): Shape[] {
		const ordered = this.frameOrder.filter((id) => this.frameData.has(id))
		for (const id of this.frameData.keys()) if (!ordered.includes(id)) ordered.push(id)
		return ordered.map((id) => this.frameData.get(id)).filter((s): s is Shape => !!s)
	}

	/**
	 * Every frame as a thin dashed rectangle in the blue of the interface with its name above its
	 * top left corner, in screen pixels (spec `frames`, design D10): rebuilt when a frame, its name,
	 * the camera or the language changes.
	 */
	private drawFrames(c: Camera): void {
		const frames = this.framesInOrder()
		// The size of a name is a screen size: the document's frame names size, else 12 (change
		// `text-size-defaults`, design D7).
		const nameSize = this.textSizes.frameName ?? FRAME_NAME_SIZE
		const signature = `${frames.map((f) => `${f.id},${f.x},${f.y},${f.w},${f.h},${f.name ?? ''}`).join('|')}#${c.x},${c.y},${c.zoom},${this.language},${nameSize}`
		if (signature === this.frameSignature) return
		this.frameSignature = signature
		const nodes = frames.map((f) => {
			const def = this.definitions.get(f.kind)
			const kind = def ? translate(this.language, def.nameKey as Key) : ''
			const x = (f.x - c.x) * c.zoom
			const y = (f.y - c.y) * c.zoom
			const group = svg('g', { 'aria-label': kind })
			group.setAttribute('data-part', 'frame')
			group.setAttribute('data-shape', f.id)
			const tip = svg('title')
			tip.textContent = kind
			const rect = svg('rect', {
				x,
				y,
				width: f.w * c.zoom,
				height: f.h * c.zoom,
				fill: 'none',
				stroke: FRAME_COLOR,
				'stroke-width': 1,
				'stroke-dasharray': '6 4',
			})
			group.append(tip, rect)
			if (f.name) {
				const text = svg('text', {
					x,
					y: y - FRAME_NAME_GAP,
					fill: FRAME_COLOR,
					style: `font-size:${nameSize}px;font-family:${FRAME_FONT}`,
				})
				text.setAttribute('data-part', 'frame-name')
				text.textContent = f.name
				group.append(text)
			}
			return group
		})
		this.frameLayer.replaceChildren(...nodes)
	}

	/**
	 * Sets or clears the view of a presentation (change `presentation-mode`, design D4). Nothing of
	 * the document changes: the camera of the core is untouched and comes back when it is cleared.
	 */
	setViewOverride(view: Camera | null): void {
		this.viewOverride = view
		const display = view ? 'none' : ''
		for (const layer of [
			this.gridLayer,
			this.frameLayer,
			this.groupOutlines,
			this.brush,
			this.handles,
			this.endHandles,
			this.connectionHandles,
			this.textBoxLayer,
			this.lockLayer,
			this.guidesLayer,
			this.overlay,
		])
			layer.style.display = display
		const camera = view ?? this.lastCamera
		if (camera) this.drawCamera(camera)
	}

	private drawCamera(c: Camera): void {
		const signature = `${c.x},${c.y},${c.zoom}`
		if (signature === this.cameraSignature) return
		this.cameraSignature = signature
		this.camera.setAttribute('transform', `scale(${c.zoom}) translate(${-c.x} ${-c.y})`)
		this.cameraRest.step()
	}
}

/** True when two sets of text sizes give every family the same size. */
function sameTextSizes(a: TextSizes, b: TextSizes): boolean {
	const keys = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof TextSizes>
	for (const key of keys) if ((a[key] ?? undefined) !== (b[key] ?? undefined)) return false
	return true
}
