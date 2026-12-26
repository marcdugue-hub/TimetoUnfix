import type { Editor } from '@tiptap/core'
import type {
	BaseMarkerCommand,
	Camera,
	Command,
	CommandOutcome,
	ComposeCommand,
	ConnectorStyleChange,
	Delta,
	Description,
	Document,
	DocumentColor,
	DocumentProperties,
	FrameRatio,
	HistoryCounts,
	ImageCode,
	ImageItem,
	ImageResult,
	Input,
	KindInfo,
	LockState,
	MenuTarget,
	Mods,
	OpenCode,
	OpenResult,
	PageInfo,
	Patch,
	PlaceLayout,
	Shape,
	ShapeDef,
	Size,
	SlideInfo,
	StackCommand,
	StackCommands,
	Stage,
	StyleChange,
	TemplateTaken,
	TextSizes,
	ToolColumn,
	ToolFamily,
	VerticalAlign,
} from '../../core-pkg/board'
import init, {
	Board,
	command_schema,
	connector_label_point,
	drag_distance,
	encode_document,
	is_marked_copy,
	kinds,
	link_address,
	pasted_plain,
	pasted_plain_structure,
	pasted_rich,
	read_clipboard,
	read_text,
	template_file,
	write_text,
} from '../../core-pkg/board'
import type {
	ClipboardRead,
	HostAdapter,
	HostCommand,
	HostFile,
	HostImage,
	PdfPage,
	RenderJob,
	RenderResult,
	SaveMode,
} from '../../host'
import type { ExportInfo, ExportScope } from '../export/ExportDialog'
import { frameBox, frameParts, partsOfIds, type ScopeShape, selectionIds } from '../export/scope'
import type { FrameNameSession } from '../frames/FrameNameField'
import type { FrameSession } from '../frames/FrameToolbar'
import type { DeviceClass } from '../touch/device'
import { TouchTracker } from '../touch/gestures'

/** The height of the name field of a frame, in pixels (its CSS). */
const FRAME_FIELD_HEIGHT = 20

import { readImageFiles } from '../../host/read-images'
import { DEFAULT_LANGUAGE, isLanguage, type Language } from '../../i18n'
import type { Card, Deck } from '../cards/catalog'
import { cardLanguage, findCard } from '../cards/resolve'
import type { AssetSharing } from '../collab/client'
import {
	boxOfParts,
	buildFromSnapshot,
	type ExportSnapshot,
	type ExportSource,
	snapshotExport,
	TooLargeError,
} from '../export/build'
import {
	type Choices,
	type DialogChoices,
	initialChoices,
	recordedChoices,
	shouldRecord,
} from '../export/choices'
import type { ExportAnswer } from '../export/ExportDialog'
import { exportFileName, exportFileNames, PRESENTATION_PART } from '../export/name'
import { boxPageSize, framePageSize } from '../export/pdf'
import { checkSize, pixelSize } from '../export/size'
import { buildThumbnail, thumbnailBox } from '../export/thumbnail'
import { stepTarget } from '../pages/navigation'
import { type Box, slideCamera } from '../presentation/fit'
import { starterFrame } from '../starter'
import { loadFonts } from '../text/fonts'
import { type TextCodec, TextLayout } from '../text/layout'
import { TextOverlay } from '../text/overlay'
import { pastedStructure } from '../text/paste'
import {
	documentFamilySize,
	type ShownTextSize,
	shownTextSize,
	type TextSizeGesture,
	textSizeTargets,
} from '../text/size'
import { textSpecFor } from '../text/spec'
import { effectiveVerticalAlign } from '../text/valign'
import { atZoomMax, atZoomMin, fitCamera, stepZoom, unionBox, type ZoomRect } from '../zoom'
import { sessionSeed } from './authorSeed'
import { badgeNumber } from './badge'
import { boardOwnsClipboardEvent } from './clipboard-events'
import { edgeScrollStep } from './edgeScroll'
import {
	HAND_OFF,
	type Hand,
	blur as handBlur,
	cancel as handCancel,
	handCursor,
	press as handPress,
	release as handRelease,
	spaceDown,
	spaceUp,
	toolOff,
	toolOn,
} from './hand'
import { type ImageReason, type ImageRefusal, ImageUrls, sniffMime } from './image'
import { commandFor, type KeyCommand, platformNow } from './key-bindings'
import { boardOwnsKeyEvent, isBoardKey, pageKeyOwner } from './keyboard-events'
import { isMarker } from './marker'
import { modalDialogOpen } from './modal-dialog'
import { type NavigationMode, wheelInput } from './navigation'
import { type PasteFile, type PastePlan, pasteDataOfRead, planPaste } from './paste-plan'
import { boundsOf } from './rotation'
import { Scene } from './scene'
import {
	type ConnectorStyleValues,
	connectorStyleValues,
	type ShapeStyleValues,
	shapeStyleValues,
} from './style-session'

const PLATFORM = platformNow()
const IS_MAC = PLATFORM === 'darwin'

/** The four commands the page runs itself, with no button: the file commands of the toolbar. */
const FILE_COMMANDS = new Set<KeyCommand>(['new', 'open', 'save', 'saveAs'])

/** The keys of the free stack and the command of the core each one sends (`stacking-order`). */
const STACK_KEYS: Partial<Record<KeyCommand, StackCommand>> = {
	bringToFront: 'bringToFront',
	bringForward: 'bringForward',
	sendBackward: 'sendBackward',
	sendToBack: 'sendToBack',
}

/** What the page gives the gateway for its context menu (change `stacking-order`, design D8). */
export interface ContextMenuHost {
	/**
	 * Opens the menu with its top left corner at a client point: the menu of the selection or the
	 * board menu (change `board-context-menu`, design D1).
	 */
	open(at: { x: number; y: number }, target: MenuTarget): void
	/** The menu is open: the browser's own context menu event opens no second one. */
	isOpen(): boolean
}

export interface PerfStats {
	/** Time from the start of a pointer move handler to the end of the drawing, in ms. */
	moves: number[]
	/** Of which: the call into the core, including both conversions across the boundary. */
	handles: number[]
	/** Of which: applying the delta to the SVG. */
	draws: number[]
	/** Intervals between animation frames, in ms. */
	frames: number[]
}

/** The text being edited: its editor and where the open shape is on the board, in screen pixels. */
export interface EditSession {
	editor: Editor
	anchor: { x: number; y: number; w: number; h: number }
	/** The text is plain (the name of an avatar): it has no marks, only the two text sub-menus. */
	plain: boolean
	/** The short toolbar of the label of a connector, read from the row of its kind. */
	short: boolean
	/** The font key of the shape, or `undefined` for the system font (spec `text-style`). */
	font: string | undefined
	/** The text colour of the shape, or `undefined` for Automatic, the colour of its kind. */
	textColor: string | undefined
	/** The slot of the document colours the text colour references, if any (`document-colors`). */
	textColorSlot: number | undefined
	/** The colour Automatic draws: the `text.color` of the kind. */
	automaticColor: string
	/** The effective vertical alignment of the label, or `undefined` for a text that offers none. */
	verticalAlign: VerticalAlign | undefined
	/** What the text size control shows for the open text (change `text-size`). */
	textSize: ShownTextSize
	/** The address a link gets from what the user typed, or nothing when its scheme is not accepted. */
	linkAddress(input: string): string | undefined
}

/** The only selected avatar, while its toolbar is shown, and where it is on the board in screen pixels. */
export interface AvatarSession {
	id: string
	face: string
	lead: boolean
	font: string | undefined
	textColor: string | undefined
	/** The slot of the document colours the text colour references, if any (`document-colors`). */
	textColorSlot: number | undefined
	automaticColor: string
	/** The avatar carries a text box: its toolbar offers the reset button (spec `text-box`). */
	textBox: boolean
	/** What the text size control shows (change `text-size`). */
	textSize: ShownTextSize
	anchor: { x: number; y: number; w: number; h: number }
}

/**
 * The only selected Base, while its toolbar is shown: its id, its kind, its fill (or none), the
 * colour of the disc behind its house (or none, white by default), the font and the text colour of
 * its label (or none) and where it is on the board in screen pixels. A Base under the threshold of
 * its kind is a marker: the toolbar offers the marker slot the core names (spec `base-marker`).
 */
export interface BaseSession {
	id: string
	kind: string
	fill: string | undefined
	iconFill: string | undefined
	/** The slot of the document colours the disc references, if any (change `document-colors`). */
	iconFillSlot: number | undefined
	font: string | undefined
	textColor: string | undefined
	/** The slot of the document colours the text colour references, if any (`document-colors`). */
	textColorSlot: number | undefined
	automaticColor: string
	/** The Base carries a text box: its toolbar offers the reset button (spec `text-box`). */
	textBox: boolean
	/** The shape is drawn as a marker: a ring, a house inside and its name below. */
	marker: boolean
	/** The command the marker button offers, or nothing when it is not shown (design D6). */
	markerCommand: BaseMarkerCommand | undefined
	/** What the text size control shows (change `text-size`). */
	textSize: ShownTextSize
	anchor: { x: number; y: number; w: number; h: number }
}

/**
 * The only selected Investment Horizon star, while its toolbar is shown: its id, its kind and where
 * it is on the board in screen pixels (spec `investment-stars`).
 */
export interface StarSession {
	id: string
	kind: string
	anchor: { x: number; y: number; w: number; h: number }
}

/**
 * The only selected Teaming Option stamp, while its toolbar is shown: its id, its kind and where it
 * is on the board in screen pixels (spec `teaming-options`).
 */
export interface TeamSession {
	id: string
	kind: string
	anchor: { x: number; y: number; w: number; h: number }
}

/**
 * The only selected lifecycle badge, while its toolbar is shown: its id, its number and where it
 * is on the board in screen pixels (spec `lifecycle-badges`).
 */
export interface BadgeSession {
	id: string
	number: number
	anchor: { x: number; y: number; w: number; h: number }
}

/**
 * The only selected Crew, Forum or Turf, while its toolbar is shown: its id, its kind, the colour
 * of the disc behind its pictogram (or none, white by default), the font and the text colour of its
 * label (or none) and where it is on the board in screen pixels (spec `shape-toolbar`, design D8).
 */
export interface ShapeSession {
	id: string
	kind: string
	iconFill: string | undefined
	/** The slot of the document colours the disc references, if any (change `document-colors`). */
	iconFillSlot: number | undefined
	font: string | undefined
	textColor: string | undefined
	/** The slot of the document colours the text colour references, if any (`document-colors`). */
	textColorSlot: number | undefined
	automaticColor: string
	/** The shape carries a text box: its toolbar offers the reset button (spec `text-box`). */
	textBox: boolean
	/** What the text size control shows (change `text-size`). */
	textSize: ShownTextSize
	/** The shape is locked: its toolbar holds the Unlock button alone (change `shape-lock`). */
	locked: boolean
	anchor: { x: number; y: number; w: number; h: number }
}

/**
 * The only selected Post-it or free text, while its text toolbar is shown (spec `post-it` and
 * `free-text`): its id, its font and text colour (or none), the colour of its kind, the fill of a
 * Post-it (or none) with the colour its kind gives when it holds none, whether its kind takes a
 * fill from the shape, and where it is on the board in screen pixels.
 */
export interface TextSession {
	id: string
	font: string | undefined
	textColor: string | undefined
	/** The slot of the document colours the text colour references, if any (`document-colors`). */
	textColorSlot: number | undefined
	automaticColor: string
	/** The fill the shape holds, or `undefined` for the default colour of its kind. */
	fill: string | undefined
	/** The colour the palette draws its first swatch with: the fill of the definition. */
	defaultFill: string | undefined
	/** True when the kind takes a fill from its shape: only a Post-it shows the Color sub-menu. */
	fillable: boolean
	/** What the text size control shows (change `text-size`). */
	textSize: ShownTextSize
	anchor: { x: number; y: number; w: number; h: number }
}

/**
 * The selected free shapes, while the shape style bar is shown (spec `shapes`, shape-style design
 * D8): their ids, the values the bar marks (`shapeStyleValues`), whether the one selected shape
 * carries a text box (the reset button), whether the composition palette is shown above the same
 * box, and the union of their turned boxes in screen pixels.
 */
export interface ShapeStyleSession {
	ids: readonly string[]
	values: ShapeStyleValues
	textBox: boolean
	composition: boolean
	anchor: { x: number; y: number; w: number; h: number }
}

/**
 * The selected connectors, while the connector style bar is shown (spec `connectors`,
 * connector-style design D7): their ids, the values the bar marks (`connectorStyleValues`), whether
 * the composition palette is shown above the same box, and the union of the boxes of their routes
 * in screen pixels.
 */
export interface ConnectorStyleSession {
	ids: readonly string[]
	values: ConnectorStyleValues
	composition: boolean
	anchor: { x: number; y: number; w: number; h: number }
}

/**
 * The lock bar (change `lock-button-placement`, design D2): a selection, no gesture running and no
 * text open. Whether every selected element is locked (the bar then holds Unlock), whether the
 * composition palette is shown above the same box, and the union of the boxes of the selection in
 * screen pixels. The page decides when to show it from the other sessions.
 */
export interface LockBarSession {
	locked: boolean
	/** True when the selection is exactly one element (design D3). */
	single: boolean
	composition: boolean
	anchor: { x: number; y: number; w: number; h: number }
}

/**
 * Two or more selected shapes, or exactly one selected group, while the composition palette is
 * shown: the bounding box of the selection in screen pixels, the number of units and the number of
 * selected groups, so that the palette picks its buttons without knowing a rule (`groups`, design
 * D6).
 */
export interface CompositionSession {
	anchor: { x: number; y: number; w: number; h: number }
	units: number
	groups: number
	/**
	 * What the text size control shows for the selected elements that carry text, or `null` when
	 * the palette holds no control: fewer than two units, or no element with text (change
	 * `text-size`).
	 */
	textSize: ShownTextSize | null
}

/**
 * What the alert says: a refused file, a new window the browser blocked, or a file the host could
 * not write or read.
 */
export type Alert =
	| OpenCode
	| 'windowBlocked'
	| 'saveFailed'
	| 'readFailed'
	| 'textCut'
	| 'clipboardRefused'
	| 'exportFailed'
	| 'imagesLoading'

export interface UiState {
	/** The avatar whose toolbar is shown: one avatar selected, no drag, no text open. */
	avatar: AvatarSession | null
	/** The Base whose toolbar is shown: one Base selected, no gesture, no text open. */
	base: BaseSession | null
	/** The star toolbar: one Investment Horizon star selected, no gesture running, no text open. */
	star: StarSession | null
	/** The badge toolbar: one lifecycle badge selected, no gesture running, no text open. */
	badge: BadgeSession | null
	/** The team toolbar: one Teaming Option stamp selected, no gesture running, no text open. */
	team: TeamSession | null
	/**
	 * The shape toolbar: one Crew, Forum or Turf selected, no gesture running, no text open.
	 */
	shape: ShapeSession | null
	/**
	 * The text toolbar of a selected Post-it or free text: one of them selected, no gesture
	 * running and no text open (spec `post-it`, `free-text`).
	 */
	text: TextSession | null
	/**
	 * The composition palette: two or more units selected, or exactly one selected group, with no
	 * gesture running and no text open.
	 */
	composition: CompositionSession | null
	/**
	 * The shape style bar: one or more shapes selected, every one a free shape, no gesture running
	 * and no text open (spec `shapes`, shape-style design D8).
	 */
	shapeStyle: ShapeStyleSession | null
	/**
	 * The connector style bar: one or more shapes selected, every one a connector, no gesture
	 * running and no text open (spec `connectors`, connector-style design D7).
	 */
	connectorStyle: ConnectorStyleSession | null
	/**
	 * A curve connector shows its path handles (change `edit-bezier-connectors`, design D8): the
	 * page shows the reminder of the path shortcuts on the desktop device class.
	 */
	pathHandles: boolean
	/** The text being edited, while a shape is open for editing. */
	editing: EditSession | null
	/**
	 * What the selection holds for the lock command (change `shape-lock`, design D3): with only
	 * locked elements the page shows no style toolbar.
	 */
	lockState: LockState
	/** The lock bar of the selection (change `lock-button-placement`), `null` with no selection. */
	lockBar: LockBarSession | null
	/** The name of a frame open for renaming, and where its field goes (spec `frames`, D7). */
	frameName: FrameNameSession | null
	/** The selection bar of a frame: exactly one frame selected, no gesture (`frames`, D13). */
	frame: FrameSession | null
	nonOverlap: boolean
	/** The member resize rule, independent of `nonOverlap`. */
	memberNonOverlap: boolean
	/** The member scaling rule: a resized Base scales its members, independent of the two others. */
	scaleMembers: boolean
	/** The soft shadow of every filled shape (spec `shape-shadows`). */
	shadows: boolean
	/** The dot grid behind the shapes (spec `grid-snap`), off by default. */
	grid: boolean
	/** The magnet that snaps gestures to the grid (spec `grid-snap`), independent of `grid`. */
	snap: boolean
	/** The alignment guides of a move and a resize (spec `alignment-guides`), on by default. */
	guides: boolean
	/**
	 * The document has changed since its last Save or Open (spec `undo-redo`, design D2): the shell
	 * shows it with a dot in the title of the window.
	 */
	modified: boolean
	/**
	 * The language of the window: the language its document records, else the locale of the host
	 * (spec `i18n`, design D3). Never `null`; the page writes it into `document.documentElement`.
	 */
	language: Language
	/** The kind of the armed creation tool, if any. */
	tool: string | null
	/**
	 * The tool families the current page offers to the session (change `page-tool-sets`, design
	 * D3), in order: the palette, the Display group and the touch toolbar follow it. The same array
	 * while it does not change.
	 */
	tools: readonly ToolFamily[]
	/** The zoom of the camera, for the number of the zoom controls. */
	zoom: number
	/**
	 * Why the last file was refused, or that the browser blocked the new window, until the next
	 * successful open.
	 */
	alert: Alert | null
	/** The name of the file an export could not write: content, written before the message of the alert. */
	alertName: string | null
	/**
	 * Some page of the document holds a shape other than frames (change `export-empty-page`, design
	 * D1): the Export button, its key and the menu entry are enabled with it.
	 */
	exportable: boolean
	/** The kind of window the browser blocked, which the link of the alert opens. */
	blockedWindow: 'document' | 'blank' | null
	/**
	 * The files the last import refused (spec `image-import`), one line each in the alert, until a
	 * later import or open succeeds. Names and reasons: the text is written in the language of the
	 * window when it is shown, so that a change of language rewrites it.
	 */
	imageRefusals: readonly ImageRefusal[]
	/**
	 * What Undo and Redo can take back and replay (change `mobile-touch`, design D8): the touch
	 * toolbar enables its buttons from it.
	 */
	history: HistoryCounts
	/**
	 * The selection is one shape whose kind carries a text (design D8): Edit text of the touch
	 * toolbar opens it.
	 */
	textSelected: boolean
	/** The pages of the document, in order, and the id of the current one (change `pages-ui`). */
	pages: readonly PageInfo[]
	currentPage: string
	/**
	 * The slides of the presentation, in order, with their pages (change `presentation-sequence`,
	 * design D6): the list the core sent last, the same array until it sends another one.
	 */
	slides: readonly SlideInfo[]
	/** The transition of the presentation (design D5), relayed from every delta. */
	transition: Transition
	/**
	 * The filled slots of the document colours, in slot order (change `document-colors`): the row
	 * of every colour picker. The same array while they do not change.
	 */
	documentColors: readonly DocumentColor[]
}

/** The transition of the presentation: animated (the default) or cut (spec `presentation`). */
export type Transition = 'animated' | 'cut'

/**
 * The anchor of a toolbar or of the composition palette: the axis-aligned bounding box of the
 * turned outline of a selected shape, in screen pixels (spec `rotation`, design D7). For a shape
 * that carries no angle it is the box of the shape, as before.
 */
function screenAnchor(
	o: { x: number; y: number; w: number; h: number; angle?: number },
	c: Camera,
): { x: number; y: number; w: number; h: number } {
	const b = boundsOf(o)
	return { x: (b.x - c.x) * c.zoom, y: (b.y - c.y) * c.zoom, w: b.w * c.zoom, h: b.h * c.zoom }
}

function reasonOf(code: ImageCode): ImageReason {
	return code
}

/** What the gateway reads of the pointer of a palette drag (change `palette-drag-drop`). */
export interface PalettePointer {
	clientX: number
	clientY: number
	shiftKey: boolean
	altKey: boolean
	ctrlKey: boolean
	metaKey: boolean
}

function modsOf(e: {
	shiftKey: boolean
	altKey: boolean
	ctrlKey: boolean
	metaKey: boolean
}): Mods {
	return {
		shift: e.shiftKey,
		alt: e.altKey,
		ctrl: e.ctrlKey,
		meta: e.metaKey,
		accel: IS_MAC ? e.metaKey : e.ctrlKey,
	}
}

let coreReady: Promise<unknown> | undefined

/** The longest a save of an online board waits for its pictures (change `online-import-export`). */
const SAVE_WAIT_MS = 10_000

/**
 * The `.ttufx` bytes of an online document `document` titled `title`, with the bytes of its
 * images, built by the codec without a session (change `online-import-export`, design D4): the
 * Download of the documents page, which gets it as a prop.
 */
export async function buildFile(
	document: Document,
	title: string,
	assets: { id: string; bytes: Uint8Array }[],
): Promise<Uint8Array> {
	coreReady ??= init()
	await coreReady
	const blob = new Uint8Array(assets.reduce((n, a) => n + a.bytes.length, 0))
	let at = 0
	for (const a of assets) {
		blob.set(a.bytes, at)
		at += a.bytes.length
	}
	return encode_document(
		document,
		title,
		assets.map((a) => a.id),
		blob,
		new Uint32Array(assets.map((a) => a.bytes.length)),
		new Date().toISOString(),
		__APP_VERSION__,
	)
}

/**
 * The `.ttufx` bytes of a new board made from the page template `bytes` (change
 * `insert-page-template`, design D4), without a session, or the code of the refusal: the New board
 * from template of the documents page, which gets it as a prop.
 */
export async function boardFromTemplate(
	bytes: Uint8Array,
): Promise<{ bytes: Uint8Array } | { refused: string }> {
	coreReady ??= init()
	await coreReady
	try {
		return { bytes: template_file(bytes, new Date().toISOString(), __APP_VERSION__) }
	} catch (error) {
		return { refused: error instanceof Error ? error.message : 'invalid-file' }
	}
}

/**
 * The verdict of the desktop Open on the `.ttufx` bytes `bytes`, without a session (change
 * `online-import-export`, design D9): `null` when the file opens, else the code of the refusal.
 * The documents page gets it as a prop, so that it imports no value of the core.
 */
export async function checkFile(bytes: Uint8Array): Promise<string | null> {
	coreReady ??= init()
	await coreReady
	const board = new Board()
	try {
		return board.check_file(bytes) ?? null
	} finally {
		board.free()
	}
}

/**
 * The gateway between the page and the Rust core: it forwards raw input, draws what the core
 * returns and decides nothing. The controller of the architecture is the Rust `Editor`. It is
 * the only module of the page that imports values from the WASM package (foundations, D1).
 * Every forwarded event is recorded, so that a session can be replayed (core-spike, design D8).
 */
export class BoardGateway {
	private readonly log: Input[] = []
	/** The patches of the deltas since the last seed or `clearLog` (change `shape-patches`, D8). */
	private readonly patchLog: Patch[] = []
	/** The outcome of the last command the core answered (change `agent-commands`, design D14). */
	private commandOutcome: CommandOutcome | undefined
	private listeners = new Set<(state: UiState) => void>()
	/** The listeners of every delta an input gave (the online client, collab-spike design D6). */
	private readonly deltaListeners = new Set<(delta: Delta) => void>()
	private pressed = false
	/**
	 * The edge scroll of a mouse or pen drag (change `drag-edge-scroll`, design D2): the pointer
	 * type of the press, the last board point and modifiers of the pointer while the button is
	 * down, the pending frame, and whether a presentation runs.
	 */
	private pressType = 'mouse'
	private edgeAt: { x: number; y: number } | null = null
	private edgeMods: Mods = { shift: false, alt: false, ctrl: false, meta: false, accel: false }
	private edgeFrame = 0
	private presenting = false
	/** The navigation mode of the wheel, a preference of the page (change `mouse-wheel-zoom`). */
	private navigation: NavigationMode = 'trackpad'
	/** The temporary Hand and the middle pan (change `mouse-wheel-zoom`, design D4). */
	private hand: Hand = HAND_OFF
	/** The board point of the pointer at the last step of a running Hand pan. */
	private panAt: { x: number; y: number } | null = null
	/**
	 * A middle press began over the board and its release has not finished: the paste of the
	 * primary selection that Chromium on Linux makes on that release is dropped (design D4). The
	 * prevented pointerdown suppresses the compatibility mousedown, so preventing it cannot stop
	 * that paste.
	 */
	private middleHeld = false
	/**
	 * The control that last took the focus from a press of the pointer, not from the keyboard: it
	 * leaves Space to the board (a key pressed later would make it `:focus-visible`).
	 */
	private pointerFocus: Element | null = null
	private perfOn = false
	private perfMoves: number[] = []
	private perfHandles: number[] = []
	private perfDraws: number[] = []
	private perfFrames: number[] = []
	private frameHandle = 0
	private lastFrame = 0

	/** The name of the file the document was saved in or opened from, `null` before any of both. */
	private fileName: string | null = null
	private alert: Alert | null = null
	/** The name of the file the last export could not write (the alert names it). */
	private failedExport: string | null = null
	/** Opens the Export dialog: the page gives it, the key of the command calls it. */
	private exportOpener: (() => void) | null = null
	/**
	 * Starts the presentation (change `presentation-mode`): the page gives it, the shortcut and the
	 * present command of the View menu call it.
	 */
	private presentOpener: ((from: 'first' | 'here') => void) | null = null
	/** The context menu of the page: opens it at a client point, and says whether it is open. */
	private contextMenu: ContextMenuHost | null = null
	/** The board point where the last menu was opened, where a paste from it goes. */
	private menuAt: { x: number; y: number } | null = null
	/** The files the last import refused, shown as the lines of the alert. */
	private refusals: ImageRefusal[] = []
	/** The blob URL of each asset an image shows, revoked when the document is replaced. */
	private readonly imageUrls: ImageUrls
	/** The valid file whose window the browser blocked, or the blank window New asked for. */
	private blocked: { document: HostFile } | { blank: true } | null = null
	private opens = 0
	private imports = 0
	/** The last point of the board the pointer was over, in screen pixels relative to the board. */
	private pointer: { x: number; y: number } | null = null
	/** The class of the device the page runs on (change `mobile-touch`, design D1, D2). */
	private deviceClass: DeviceClass = 'desktop'
	/** The board is view only on this device (a phone, design D5), whatever `setReadOnly` asks. */
	private deviceViewOnly = false
	/** What `setReadOnly` last asked (the connection, the role). */
	private readOnlyAsked = false
	/** A palette drag is previewed on the board (change `palette-drag-drop`, design D4). */
	private dropPreviewed = false
	/** The fingers on the board (change `mobile-touch`, design D3). */
	private readonly touch = new TouchTracker({
		deviceClass: () => this.deviceClass,
		touchesBackground: (x, y) => this.board.touches_background(x, y),
		camera: () => this.board.camera(),
	})
	private lastDelta: Delta | undefined
	/**
	 * The three properties of the document, read from the core when it is seeded or opened and
	 * after every properties input (spec `document-properties`, design D3). The document is their
	 * only home: this cache is never written to the `UiState`.
	 */
	private props: DocumentProperties = {}
	/**
	 * The language the document records, or `null` when it records none (spec `i18n`, design D3).
	 * The document is its only home; this cache is read after a seed, an open and a change.
	 */
	private storedLanguage: Language | null = null
	/** The language of the window: the document's, else the host locale. Never `null`. */
	private language: Language
	/**
	 * The modified state of the document, as the last delta said (spec `undo-redo`, design D2): it
	 * is what the shell shows as the dot, and it is false again only once the host confirmed a
	 * write. Session state: never in the document and never an undo step.
	 */
	private modified = false
	/** The last value reported to the host, so that only a change is reported. */
	private reportedModified = false

	private readonly overlay: TextOverlay
	/** The shape the overlay is open over. */
	private overlayId: string | null = null

	private constructor(
		readonly board: Board,
		/** The kinds the palette offers, in layer order, back to front. */
		readonly definitions: readonly ShapeDef[],
		/** The ten lifecycle stages: the colour and the icon of a badge by number. */
		readonly stages: readonly Stage[],
		private readonly root: SVGSVGElement,
		private readonly scene: Scene,
		private readonly host: HostAdapter,
		layout: TextLayout,
	) {
		// The first paint of a page, before the board is loaded, is in English: the language of a
		// window is the one its document records, English when it records none (design D3).
		this.language = DEFAULT_LANGUAGE
		this.scene.setLanguage(this.language)
		this.imageUrls = new ImageUrls(
			(id) => {
				const bytes = this.board.asset(id)
				return bytes ? { bytes, mime: sniffMime(bytes) } : undefined
			},
			(bytes, mime) => URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime })),
			(url) => URL.revokeObjectURL(url),
		)
		this.scene.setImageSource((id) => this.imageUrls.url(id))
		this.overlay = new TextOverlay(
			root.parentElement ?? document.body,
			layout,
			{
				read: read_text,
				write: write_text,
				linkAddress: link_address,
				pastedPlain: pasted_plain_structure,
				isMarkedCopy: is_marked_copy,
			},
			(e) => this.forwardWheel(e),
			(e) => this.openLinkAt(e),
			() => this.endEdit(),
		)
	}

	/** Loads the core once, then builds a gateway that draws into `root`. */
	static async create(root: SVGSVGElement, host: HostAdapter): Promise<BoardGateway> {
		coreReady ??= init()
		// The fonts are loaded before the first draw, so that the first measure of a file that
		// names one sees the real faces and not a fallback (spec `text-style`, design D3).
		await Promise.all([coreReady, loadFonts()])
		const board = new Board()
		const { kinds, stages } = board.definitions()
		const layout = new TextLayout({ read: read_text })
		const scene = new Scene(root, kinds, layout, stages)
		// The rows of the legend are derived by the core and drawn by the scene; this is the one
		// place that reads them (spec `legend`, design D7).
		scene.setLegendSource(() => board.legend_rows().rows)
		// The point of the label of a connector comes from the core, which hits it there
		// (connector-label, design D7).
		scene.setLabelPoint((connector) => connector_label_point(connector))
		const gateway = new BoardGateway(board, kinds, stages, root, scene, host, layout)
		// The session starts with its author seed, a recorded input (change `author-scoped-ids`,
		// design D1, D3): the core draws nothing, the page does.
		const search = typeof window === 'undefined' ? '' : window.location.search
		const seed = sessionSeed(search, () => crypto.getRandomValues(new Uint8Array(4)))
		if (seed !== null) gateway.send({ type: 'setAuthorSeed', seed, t: 0 })
		// A face that arrives late invalidates every fit that used a fallback: the cache is
		// cleared and the last state drawn again.
		if (typeof document !== 'undefined' && document.fonts) {
			document.fonts.addEventListener('loadingdone', () => {
				layout.clear()
				if (gateway.lastDelta) gateway.scene.apply(gateway.lastDelta)
			})
		}
		return gateway
	}

	// ---------------------------------------------------------------- core calls

	/** Sends one input to the core and draws the result. */
	send(input: Input, record = true): Delta {
		if (record) this.log.push(input)
		const timed = this.perfOn && input.type === 'pointerMove'
		const t0 = timed ? performance.now() : 0
		const delta = this.board.handle(input)
		if (delta.command) this.commandOutcome = delta.command
		if (delta.patch) this.patchLog.push(delta.patch)
		const t1 = timed ? performance.now() : 0
		this.scene.apply(delta)
		this.syncEditor(delta)
		this.emit(delta)
		// A background read of another page is local (change `board-thumbnails`, design D1b).
		if (!this.quiet) for (const listener of this.deltaListeners) listener(delta)
		// A patch of another participant may change the language of the document (change
		// `online-images`: a refusal shown to a reader follows the owner's language).
		if (input.type === 'remotePatch' && this.languageChanged()) {
			this.readLanguage()
			this.publish()
		}
		// A title set from the documents page, or by another participant, reaches the dialog
		// (change `documents-page`, design D13).
		if (input.type === 'remotePatch' && input.patch.ops.some((op) => op.op === 'properties')) {
			this.readProperties()
		}
		if (timed) {
			this.perfHandles.push(t1 - t0)
			this.perfDraws.push(performance.now() - t1)
		}
		// The core has no layout: after each step of a resize of a shape with text, the page says
		// how tall the text needs the box to be at the new width, in the same task so that the
		// intermediate state is never painted. A replay carries these inputs in its log.
		// A text a command set, or a page entered after an open, that no page measured yet: the page
		// measures it and the core grows its shape (change `agent-commands`, design D15).
		if (record && (delta.fit?.length ?? 0) > 0) this.fitTexts(delta)
		if (record && input.type === 'pointerMove' && delta.resizing) return this.measureResized(delta)
		if (record && delta.measure.length > 0) return this.measureExtents(delta)
		if (record) return this.measureFrameNames(delta)
		return delta
	}

	/**
	 * Measures the texts a delta lists in `fit` at the width of their shape and sends the heights
	 * (design D15), in the same task, so that the log holds them and a replay needs no layout.
	 */
	private fitTexts(delta: Delta): void {
		const heights = (delta.fit ?? []).flatMap((id) => {
			const shape = delta.changed.find((s) => s.id === id)
			const minHeight = shape ? this.scene.neededHeight(id, shape.w) : undefined
			return minHeight === undefined ? [] : [{ id, minHeight }]
		})
		if (heights.length > 0) this.send({ type: 'textFitted', heights, t: performance.now() })
	}

	/**
	 * The core hits the name of a frame from the size the page measures (spec `frames`, design D4):
	 * a new or renamed name is measured and sent in the same task, so that the log holds it.
	 */
	private measureFrameNames(delta: Delta): Delta {
		let last = delta
		for (const extent of this.scene.frameNameExtents())
			last = this.send({ type: 'nameExtent', ...extent, t: performance.now() })
		return last
	}

	/**
	 * The core asks for the drawn size of the names it lists in `Delta.measure`: the page measures
	 * each one and answers in the same task, so that the answer is in the log and a replay needs no
	 * layout. A text that is not there any more is not answered.
	 */
	private measureExtents(delta: Delta): Delta {
		let last = delta
		for (const id of delta.measure) {
			const extent = this.scene.extentOf(id)
			if (!extent) continue
			last = this.send({
				type: 'textExtent',
				id,
				text: extent.text,
				width: extent.width,
				height: extent.height,
				t: performance.now(),
			})
		}
		return last
	}

	private measureResized(delta: Delta): Delta {
		const id = delta.resizing
		const outline = delta.selection.find((o) => o.id === id)
		const minHeight = id && outline ? this.scene.neededHeight(id, outline.w) : undefined
		if (!id || minHeight === undefined || !outline) return delta
		return this.send({
			type: 'textMeasured',
			id,
			width: outline.w,
			minHeight,
			t: performance.now(),
		})
	}

	seed(doc: Document): void {
		this.log.length = 0
		this.patchLog.length = 0
		this.pressed = false
		this.imageUrls.clear()
		const delta = this.board.seed(doc)
		this.scene.apply(delta)
		this.syncEditor(delta)
		this.readLanguage()
		this.emit(delta)
		this.measureExtents(delta)
		this.measureFrameNames(delta)
		this.readProperties()
	}

	/**
	 * The class of the device (change `mobile-touch`, design D2): on a phone the tracker pans
	 * every first finger and forwards no touch press to the core.
	 */
	setDeviceClass(cls: DeviceClass): void {
		this.deviceClass = cls
	}

	/**
	 * The drag distance of the board in screen pixels, read from the core (change
	 * `palette-drag-drop`, design D4): a press on a palette tile that moves this far is a drag.
	 */
	dragDistance(): number {
		return drag_distance()
	}

	/**
	 * A palette tile dragged to a client point (change `palette-drag-drop`, design D4): over the
	 * board the core previews the drop; elsewhere the preview ends, once.
	 */
	paletteDrag(kind: string, pointer: PalettePointer): void {
		if (this.overBoard(pointer)) {
			this.dropPreviewed = true
			this.send({
				type: 'paletteDrag',
				kind,
				...this.local(pointer),
				mods: modsOf(pointer),
				t: performance.now(),
			})
		} else if (this.dropPreviewed) this.paletteDragEnd()
	}

	/**
	 * A palette tile released at a client point (design D4): over an editable board, one element of
	 * its kind is created there as a click placement creates it; elsewhere nothing.
	 */
	paletteDrop(kind: string, pointer: PalettePointer): void {
		if (!this.overBoard(pointer) || this.readOnly()) {
			this.paletteDragEnd()
			return
		}
		this.dropPreviewed = false
		this.send({
			type: 'paletteDrop',
			kind,
			...this.local(pointer),
			mods: modsOf(pointer),
			t: performance.now(),
		})
	}

	/** A palette drag ends with nothing dropped (design D4): the preview goes, nothing recorded. */
	paletteDragEnd(): void {
		this.dropPreviewed = false
		this.send({ type: 'paletteDragEnd', t: performance.now() })
	}

	/**
	 * The client point is over the board (design D4): the topmost element there is the board or
	 * inside it, not a toolbar, a panel, a dialog or the palette drawn over it.
	 */
	private overBoard(pointer: { clientX: number; clientY: number }): boolean {
		const hit = document.elementFromPoint(pointer.clientX, pointer.clientY)
		return hit !== null && this.root.contains(hit)
	}

	/**
	 * The board is read-only here (change `board-context-menu`, design D7): asked for a reader or a
	 * lost connection, or a phone that only views.
	 */
	readOnly(): boolean {
		return this.readOnlyAsked || this.deviceViewOnly
	}

	/**
	 * Turns the board read-only while an online page has lost its connection, or editable again
	 * (change `online-client`, design D4). Session state, sent unrecorded.
	 */
	setReadOnly(on: boolean): void {
		this.readOnlyAsked = on
		this.send({ type: 'setReadOnly', on: on || this.deviceViewOnly, t: 0 }, false)
	}

	/**
	 * The navigation mode that decides what the wheel does (change `mouse-wheel-zoom`, design D1).
	 * A preference of the page, not an input: it is neither recorded nor replayed.
	 */
	setNavigation(mode: NavigationMode): void {
		this.navigation = mode
	}

	/**
	 * Makes the board view only for the device (change `mobile-touch`, design D5): a phone. The
	 * flag holds whatever `setReadOnly` is asked afterwards, so that a reconnection keeps it.
	 */
	setDeviceViewOnly(on: boolean): void {
		this.deviceViewOnly = on
		this.setReadOnly(this.readOnlyAsked)
	}

	/**
	 * The elements the other participants of an online board hold (change `presence`, design D5):
	 * neither selectable nor changeable here. Session state, sent unrecorded.
	 */
	setHeld(ids: string[]): void {
		this.send({ type: 'setHeld', ids, t: 0 }, false)
	}

	/** The box of shape `id` of the current page, in board units, or null (change `presence`). */
	boxOf(id: string): { x: number; y: number; w: number; h: number } | null {
		const s = this.scene.dataOf(id)
		return s ? { x: s.x, y: s.y, w: s.w, h: s.h } : null
	}

	/** The camera of the board, as the core holds it. */
	camera(): Camera {
		return this.board.camera()
	}

	/** Fixture: places the camera. It is not an input, so it is not recorded. */
	setCamera(camera: Camera): void {
		const delta = this.board.set_camera(camera)
		this.scene.apply(delta)
		this.syncEditor(delta)
		this.emit(delta)
	}

	/**
	 * Frames the starting document once, at start (change `starter-board`, design D5): the board
	 * area measured here, the arithmetic in `starterFrame`, and one recorded `setCamera` input.
	 * The camera inputs are session state and never an undo step (decision 0020).
	 */
	startBoard(size: Size): void {
		const r = this.root.getBoundingClientRect()
		const { centerX, centerY, zoom } = starterFrame(r.width, r.height, size)
		this.send({
			type: 'setCamera',
			centerX,
			centerY,
			zoom,
			width: r.width,
			height: r.height,
			t: performance.now(),
		})
	}

	setNonOverlap(enabled: boolean): void {
		this.send({ type: 'setNonOverlap', enabled, t: performance.now() })
	}

	setMemberNonOverlap(enabled: boolean): void {
		this.send({ type: 'setMemberNonOverlap', enabled, t: performance.now() })
	}

	setScaleMembers(enabled: boolean): void {
		this.send({ type: 'setScaleMembers', enabled, t: performance.now() })
	}

	setShadows(enabled: boolean): void {
		this.send({ type: 'setShadows', enabled, t: performance.now() })
	}

	setGrid(enabled: boolean): void {
		this.send({ type: 'setGrid', enabled, t: performance.now() })
	}

	setSnap(enabled: boolean): void {
		this.send({ type: 'setSnap', enabled, t: performance.now() })
	}

	setGuides(enabled: boolean): void {
		this.send({ type: 'setGuides', enabled, t: performance.now() })
	}

	/**
	 * The name a save suggests: the name of the window's file, or for an online board its title
	 * (change `online-import-export`, design D4), else `untitled.ttufx`.
	 */
	private saveName(): string {
		if (this.sharing === null) return this.fileName ?? 'untitled.ttufx'
		const title = (this.board.properties().title ?? '').trim()
		return `${title || 'untitled'}.ttufx`
	}

	/**
	 * Saves: the core makes the bytes, the host takes them. Neither the page nor the host reads
	 * the format. `now` comes from here because the core reads no clock. The host answers with the
	 * name it wrote (the window then goes by that name) or nothing when the user canceled; a host
	 * that cannot write rejects, and the alert says so, the file of the window left as it was.
	 */
	async save(mode: SaveMode = 'save'): Promise<void> {
		// A text still being typed is part of the document: the edit ends as a click outside would.
		this.endEdit()
		// The template editor saves to its server instead (change `personal-page-templates`, D10).
		if (this.saveHandler) return this.saveHandler()
		// An online board waits for the pictures still on their way, at most 10 s (change
		// `online-import-export`, design D4).
		await this.sharing?.settled(SAVE_WAIT_MS)
		let bytes: Uint8Array
		try {
			bytes = this.board.save(new Date().toISOString(), __APP_VERSION__)
		} catch (error) {
			// An image still missing: no file with missing images (design D4).
			if (this.sharing === null) throw error
			this.alert = 'imagesLoading'
			this.blocked = null
			this.reportModified(true)
			this.publish()
			return
		}
		let written = false
		try {
			const saved = await this.host.saveFile({ name: this.saveName(), bytes }, mode)
			if (saved) {
				written = true
				this.fileName = saved.name
				if (this.alert === 'saveFailed' || this.alert === 'readFailed') {
					this.alert = null
				}
			}
		} catch {
			this.alert = 'saveFailed'
			this.blocked = null
		}
		// Only a write the host confirmed makes the revision the saved one: a canceled dialog, a
		// refused target and a failed write leave the document modified (design D1).
		if (written) {
			this.board.mark_saved()
			this.modified = false
		}
		// The shell's "save then close" waits for this report, which must come at the end of every
		// attempt, a canceled one included (design D7).
		this.reportModified(true)
		this.publish()
	}

	/** Allows or refuses frames in this session: the template editor refuses them, so that a paste
	 * leaves them out (change `personal-page-templates`, design D9). */
	setFramesAllowed(on: boolean): void {
		this.board.set_frames_allowed(on)
	}

	/** The commands of the File group the toolbar leaves out, by the test id of their button: New
	 * and Open do nothing from the keyboard either (the template editor, change
	 * `personal-page-templates`, design D10). */
	private hiddenCommands: ReadonlySet<string> = new Set()

	setHiddenCommands(ids: ReadonlySet<string>): void {
		this.hiddenCommands = ids
	}

	/** What Save and its shortcut do in place of a file, when set (the template editor). */
	private saveHandler: (() => Promise<void>) | null = null

	/** Makes Save and its shortcut call `handler` instead of writing a file (change
	 * `personal-page-templates`, design D10), or a file again with `null`. */
	setSaveHandler(handler: (() => Promise<void>) | null): void {
		this.saveHandler = handler
	}

	/**
	 * The `.ttufx` bytes of a personal template made of the page `pageId` (change
	 * `personal-page-templates`, design D8): the core's snapshot of the page, titled with its name,
	 * with the bytes of the images it shows, waiting for the pictures still on their way as the
	 * online Save does. `imagesLoading` while one of them is still missing.
	 */
	async pageTemplateFile(
		pageId: string,
		{ endEdit = true }: { endEdit?: boolean } = {},
	): Promise<Uint8Array | 'imagesLoading'> {
		// The autosave of the template editor leaves a text being typed open.
		if (endEdit) this.endEdit()
		await this.sharing?.settled(SAVE_WAIT_MS)
		const document = this.board.page_template(pageId)
		const assets: { id: string; bytes: Uint8Array }[] = []
		for (const { id } of document.assets ?? []) {
			const bytes = this.board.asset(id)
			if (!bytes) return 'imagesLoading'
			assets.push({ id, bytes })
		}
		return buildFile(document, document.pages?.[0]?.name ?? '', assets)
	}

	/**
	 * Tells the host the modified state of the document when it changed, or always when `force`
	 * is set (the end of a save attempt). The page keeps the last value it reported, so a redraw
	 * that changes nothing tells the shell nothing.
	 */
	private reportModified(force = false): void {
		if (!force && this.modified === this.reportedModified) return
		this.reportedModified = this.modified
		this.host.setDocumentModified(this.modified)
	}

	/**
	 * Opens: the host gives bytes, the core checks them and names the reason it refuses, and a valid
	 * file opens in a new window; this window is never touched. Open and Save are not gestures on
	 * the document, so they are not in the event log.
	 */
	async open(): Promise<void> {
		try {
			let file: HostFile | null
			try {
				file = await this.host.openFile()
			} catch {
				this.alert = 'readFailed'
				this.refusals = []
				this.blocked = null
				this.publish()
				return
			}
			if (!file) return
			const refusal = this.board.check_file(file.bytes)
			if (refusal) {
				this.alert = refusal
				this.refusals = []
				this.blocked = null
				this.publish()
				return
			}
			await this.launch(file)
		} finally {
			this.opens++
		}
	}

	/** Asks the host for a window on a file; a window the browser blocks is offered as a link. */
	private async launch(file: HostFile): Promise<void> {
		const answer = await this.host.openInNewWindow(file)
		this.refusals = []
		this.alert = answer === 'blocked' ? 'windowBlocked' : null
		this.blocked = answer === 'blocked' ? { document: file } : null
		this.publish()
	}

	/**
	 * New: a window on a blank document, from the host, which starts on the starting board of
	 * `starter-board`. Nothing of this window changes: not the document, the history, the selection,
	 * the armed tool or the camera. A window the browser blocks is offered as a link, as Open does.
	 */
	async newDocument(): Promise<void> {
		const answer = await this.host.newWindow()
		this.refusals = []
		this.alert = answer === 'blocked' ? 'windowBlocked' : null
		this.blocked = answer === 'blocked' ? { blank: true } : null
		this.publish()
	}

	// ---------------------------------------------------------------- images

	/** How the images of an online board are shared; `null` for a local page (online-images). */
	private sharing: AssetSharing | null = null

	setSharing(sharing: AssetSharing | null): void {
		this.sharing = sharing
	}

	/** True when the core holds the bytes of asset `id`. */
	hasAsset(id: string): boolean {
		return this.board.asset(id) !== undefined
	}

	/** Takes in the bytes of a picture read from the server: the asset the core made, if any. */
	addAsset(bytes: Uint8Array): { assetId: string; fresh: boolean } | null {
		const taken = this.addImageAsset(bytes)
		return 'error' in taken ? null : taken
	}

	/** Drops an asset taken in again. */
	discardAsset(id: string): void {
		this.board.discard_asset(id)
	}

	/**
	 * Sends asset `id` to the server of an online board before it is placed (change
	 * `online-images`, design D9): `null` when it is shared (or the page is local), otherwise the
	 * reason of the refusal.
	 */
	private async share(id: string): Promise<ImageReason | null> {
		const sharing = this.sharing
		if (!sharing) return null
		const bytes = this.board.asset(id)
		if (!bytes) return 'unsupported'
		const answer = await sharing.upload(bytes, id)
		return answer.ok ? null : serverReason(answer.code)
	}

	/** Draws the board again, once a picture arrived from the server. */
	redraw(): void {
		this.scene.apply(this.board.full_delta())
	}

	/**
	 * Takes in the bytes of one image file: the core validates, strips or sanitizes, hashes and
	 * stores them, and answers the asset (spec `image-import`, design D12, piece 1). It adds no
	 * shape and no undo step. The bundled cards of a later change use the same call.
	 */
	addImageAsset(
		bytes: Uint8Array,
	):
		| { assetId: string; fresh: boolean; mime: string; width: number; height: number }
		| { error: ImageReason } {
		const result: ImageResult = this.board.prepare_image(bytes)
		if ('error' in result) return { error: reasonOf(result.error) }
		return result.ok
	}

	/**
	 * Places images that are already assets at the center of the view, or with the first one on
	 * `at`, a point of the board in screen pixels, 24 units apart, selected, as one undo step (spec
	 * `image-import`, design D12, pieces 2 and 3).
	 */
	placeImages(
		items: ImageItem[],
		at?: { x: number; y: number },
		options: { kind?: string; layout?: PlaceLayout } = {},
	): void {
		if (items.length === 0) return
		const r = this.root.getBoundingClientRect()
		this.send({
			type: 'placeImages',
			width: r.width,
			height: r.height,
			at,
			images: items,
			kind: options.kind,
			layout: options.layout,
			t: performance.now(),
		})
	}

	// ----------------------------------------------------------------- the official cards

	/**
	 * The cards dialog: puts one card on the board, in the language of the document, at the center
	 * of the view and stacked after the cards already there (spec `unfix-cards`). Answers false,
	 * with nothing changed, when the file of the card cannot be read or is refused.
	 */
	addCard(deck: Deck, card: Card): Promise<boolean> {
		return this.placeCards(deck, [card], 'stack')
	}

	/** The cards dialog: puts every card of a deck on the board in one grid and one undo step. */
	addDeck(deck: Deck): Promise<boolean> {
		return this.placeCards(deck, deck.cards, 'grid')
	}

	/**
	 * Reads the files of the cards, takes each in as an ordinary asset (the same pipeline as an
	 * imported image) and places them in one `placeImages` input of the kind `card`. A file that
	 * cannot be read stops the whole gesture before any placement, and the assets it took in are
	 * dropped again, so that nothing is left behind.
	 */
	private async placeCards(
		deck: Deck,
		list: readonly Card[],
		layout: PlaceLayout,
	): Promise<boolean> {
		this.endEdit()
		const { cardUrl } = await import('../cards/urls')
		const items: ImageItem[] = []
		const fresh: string[] = []
		let failed = false
		for (const card of list) {
			const address = cardUrl(deck.id, card, this.language)
			let bytes: Uint8Array | null = null
			try {
				const answer = address === undefined ? null : await fetch(address)
				if (answer?.ok) bytes = new Uint8Array(await answer.arrayBuffer())
			} catch {
				bytes = null
			}
			const taken = bytes ? this.addImageAsset(bytes) : null
			if (!taken || 'error' in taken) {
				failed = true
				break
			}
			if (taken.fresh) fresh.push(taken.assetId)
			// A card the server refuses stops the gesture like a file that cannot be read.
			if ((await this.share(taken.assetId)) !== null) {
				failed = true
				break
			}
			items.push({ asset: taken.assetId, w: taken.width, h: taken.height })
		}
		if (failed) {
			for (const id of fresh) this.board.discard_asset(id)
			return false
		}
		this.placeImages(items, undefined, { kind: 'card', layout })
		return true
	}

	/** The Import image button: asks the host for the files and imports them. */
	async importImages(): Promise<void> {
		try {
			// A text still being typed is part of the document: the edit ends as a click outside would.
			this.endEdit()
			let files: HostImage[] | null
			try {
				files = await this.host.openImages()
			} catch {
				this.alert = 'readFailed'
				this.refusals = []
				this.blocked = null
				this.publish()
				return
			}
			if (!files) return
			await this.importImageFiles(files)
		} finally {
			this.imports++
		}
	}

	/** How many imports have ended (placed, refused or canceled), for the test hook. */
	importCount(): number {
		return this.imports
	}

	/**
	 * Imports the files the host gave, from the button or from a drop (`at`, a point of the board
	 * in screen pixels): each is taken in by the core, the picture is decoded once so that a file
	 * whose structure is right and whose pixels are damaged is refused, and the good ones are placed
	 * in one input. A refused file is named in the alert and stops no other. An import in which
	 * every file is refused changes nothing else (spec `image-import`).
	 */
	async importImageFiles(files: HostImage[], at?: { x: number; y: number }): Promise<void> {
		if (files.length === 0) return
		this.endEdit()
		const refusals: ImageRefusal[] = []
		const items: ImageItem[] = []
		for (const file of files) {
			if (!file.bytes) {
				refusals.push({
					name: file.name,
					reason: file.reason === 'tooLarge' ? 'tooLarge' : 'unsupported',
				})
				continue
			}
			const taken = this.addImageAsset(file.bytes)
			if ('error' in taken) {
				refusals.push({ name: file.name, reason: taken.error })
				continue
			}
			if (!(await this.decodes(taken.assetId))) {
				if (taken.fresh) this.board.discard_asset(taken.assetId)
				refusals.push({ name: file.name, reason: 'unsupported' })
				continue
			}
			const refused = await this.share(taken.assetId)
			if (refused) {
				if (taken.fresh) this.board.discard_asset(taken.assetId)
				refusals.push({ name: file.name, reason: refused })
				continue
			}
			items.push({ asset: taken.assetId, w: taken.width, h: taken.height })
		}
		this.placeImages(items, at)
		this.refusals = refusals
		this.alert = null
		this.blocked = null
		this.publish()
	}

	/**
	 * Whether the browser decodes the picture of an asset, pixels included (spec `image-import`,
	 * design D5). A PNG or a JPEG whose structure is right and whose pixels are damaged passes the
	 * core and fails here: an image element would report it loaded, so a bitmap is decoded instead.
	 * An SVG is decoded as a picture, since a bitmap cannot be made from it in every browser.
	 */
	private async decodes(assetId: string): Promise<boolean> {
		const bytes = this.board.asset(assetId)
		if (!bytes) return false
		const mime = sniffMime(bytes)
		try {
			if (mime !== 'image/svg+xml') {
				const bitmap = await createImageBitmap(new Blob([bytes as BlobPart], { type: mime }))
				bitmap.close()
				return true
			}
			const url = this.imageUrls.url(assetId)
			if (!url) return false
			const picture = new Image()
			picture.src = url
			await picture.decode()
			return true
		} catch {
			return false
		}
	}

	/** The link of the alert of a blocked window: tries again, from the click that follows it. */
	openBlocked(): void {
		if (!this.blocked) return
		if ('blank' in this.blocked) void this.newDocument()
		else void this.launch(this.blocked.document)
	}

	/** The document this window was opened for: a fresh session on it, as Open used to give. */
	openInitial(file: HostFile): boolean {
		const result = this.board.open(file.bytes)
		this.accept(file.name, result)
		return !('error' in result)
	}

	/** The shapes of the selection as the text of the clipboard, or nothing when none is selected. */
	copyText(): string | undefined {
		return this.board.copy_text()
	}

	/**
	 * Pastes the copy that a clipboard text holds where the pointer last was over the board, or at
	 * the center of the board. A text that is not a copy of this application is ignored.
	 */
	pasteText(text: string, at?: { x: number; y: number }): void {
		const fragment = read_clipboard(text)
		if (!fragment) return
		this.send({ type: 'paste', fragment, ...this.pasteAt(at), t: performance.now() })
	}

	/**
	 * Where a paste goes: the point given (where a menu was opened, change `board-context-menu`,
	 * design D5), else the last point of the board the pointer was over, or the center.
	 */
	private pasteAt(at?: { x: number; y: number }): { x: number; y: number } {
		const r = this.root.getBoundingClientRect()
		return at ?? this.pointer ?? { x: r.width / 2, y: r.height / 2 }
	}

	/** The board point where the last menu was opened. */
	menuPoint(): { x: number; y: number } | null {
		return this.menuAt
	}

	/**
	 * Pastes what a menu read from the clipboard through the host (change `board-context-menu`,
	 * design D5): the branch the paste event runs, centered on the point of the menu. A refused
	 * read says so in the alert and changes nothing else.
	 */
	pasteFromHost(read: ClipboardRead | 'refused', at?: { x: number; y: number }): void {
		if (read === 'refused') {
			this.refusals = []
			this.blocked = null
			this.alert = 'clipboardRefused'
			this.publish()
			return
		}
		this.pastePlan(planPaste<File & PasteFile>(pasteDataOfRead(read), is_marked_copy), at)
	}

	/** A read of the clipboard holds something the board can paste (the disabled Paste, D5). */
	pastes(read: ClipboardRead): boolean {
		return planPaste<File & PasteFile>(pasteDataOfRead(read), is_marked_copy).kind !== 'none'
	}

	/** Runs what a paste holds, at a point or where `pasteAt` puts it. */
	private pastePlan(plan: PastePlan<File & PasteFile>, at?: { x: number; y: number }): void {
		switch (plan.kind) {
			case 'copy':
				this.pasteText(plan.text, at)
				break
			case 'pictures':
				void this.pastePictures(plan.files, at)
				break
			case 'text':
				this.pasteForeignText(plan.text, plan.html, at)
				break
			case 'none':
				break
		}
	}

	/**
	 * Pastes a text that this application did not copy as one free Text where the pointer last was
	 * over the board (spec `clipboard`, "Pasting what this application did not copy"): the source
	 * is chosen once for both paste paths (`pastedStructure`, paste-markdown design D1), the HTML
	 * converted by the page or the plain text read by the core; the core gives the canonical
	 * paragraphs, cut at its limit, and the page measures the height they need at the width of the
	 * kind. A blank text pastes nothing. A text that was cut says so in the alert, which any other
	 * successful paste or import takes away.
	 */
	pasteForeignText(text: string, html: string, at?: { x: number; y: number }): void {
		const structure = pastedStructure(text, html, { pastedPlain: pasted_plain_structure })
		if (!structure) return
		const pasted = structure.html ? pasted_rich(structure.text) : pasted_plain(text)
		if (!pasted) return
		const minHeight = this.scene.neededHeightFor('text', pasted.text) ?? 0
		this.refusals = []
		this.blocked = null
		this.alert = pasted.cut ? 'textCut' : null
		this.send({
			type: 'pasteText',
			text: pasted.text,
			minHeight,
			...this.pasteAt(at),
			t: performance.now(),
		})
		this.publish()
	}

	/**
	 * Pastes the pictures a clipboard holds through the pipeline of the Import image button and of
	 * the drop (spec `image-import`, "A picture on the system clipboard is pasted as an image"),
	 * the first one centered under the pointer, or on the center of the view when the pointer was
	 * never over the board. A picture with no name is called `image` in the alert.
	 */
	async pastePictures(files: readonly File[], at?: { x: number; y: number }): Promise<void> {
		try {
			const images = (await readImageFiles(files)).map((f) => ({
				...f,
				name: f.name === '' ? 'image' : f.name,
			}))
			await this.importImageFiles(images, at ?? this.pointer ?? undefined)
		} finally {
			this.imports++
		}
	}

	/** The font size the text would get in a box of this size, computed afresh (for the test hook). */
	fitFor(
		kind: string,
		text: string,
		w: number,
		h: number,
		font?: string,
		box?: { x: number; y: number; w: number; h: number },
	): number | undefined {
		return this.scene.fitFor(kind, text, w, h, false, font, box)
	}

	/** What the text editor has selected, as the editor itself holds it (for the test hook). */
	editorSelection(): { from: number; to: number; text: string } | null {
		const editor = this.overlay.current
		if (!editor) return null
		const { from, to } = editor.state.selection
		return { from, to, text: editor.state.doc.textBetween(from, to, '\n') }
	}

	/** The shape open for editing, as the last delta of the core says. */
	editing(): string | null {
		return this.lastDelta?.editing ?? null
	}

	/**
	 * Opens, moves or closes the text editor so that it follows `Delta.editing`. It runs in the
	 * same task as the input that changed the state, so the editor has the focus when the next key
	 * arrives.
	 */
	private syncEditor(delta: Delta): void {
		const id = delta.editing ?? null
		const outline = delta.selection.find((o) => o.id === id)
		if (id !== this.overlayId) {
			if (this.overlayId !== null) {
				this.overlay.close()
				this.scene.setEditing(null)
				this.scene.setGrowth(null)
				this.scene.setLabelEdit(null)
			}
			this.overlayId = null
			if (id === null || !outline) return
			const def = this.definitions.find((d) => d.key === outline.kind)
			// The spec the shape is drawn with: the fixed font of an auto free text, or the range
			// of a fitted one (free-text, design D4).
			const spec = textSpecFor(def, this.scene.dataOf(id), this.scene.currentTextSizes())
			if (!spec) return
			this.overlayId = id
			const text = this.scene.textOf(id)
			const data = this.scene.dataOf(id)
			this.scene.setEditing(id)
			this.overlay.open(
				{
					id,
					x: outline.x,
					y: outline.y,
					w: outline.w,
					h: outline.h,
					textBox: this.textBoxOf(data, def),
					angle: outline.angle,
					centre: this.labelCentre(data),
				},
				text,
				spec,
				delta.camera,
				(h) => {
					// A text that grows its shape (a post-it, a free text) draws it at the height it
					// needs while typing: exactly so in the auto mode, upwards only once fitted.
					if (spec.grow) this.scene.setGrowth({ id, h })
					// The line of a connector is cut behind the open editor of its label, which grows
					// as the user types (connector-label, design D8).
					const size = this.overlay.labelSize()
					if (size) this.scene.setLabelEdit({ id, ...size })
					this.publish()
				},
				data?.font,
				data?.textColor,
				effectiveVerticalAlign(spec, data?.verticalAlign),
			)
		} else if (outline) {
			// A font, a colour or a size chosen in the text toolbar shows in the open editor at once.
			const data = this.scene.dataOf(outline.id)
			const shapeDef = this.definitions.find((d) => d.key === outline.kind)
			const spec = textSpecFor(shapeDef, data, this.scene.currentTextSizes())
			this.overlay.restyle(
				data?.font,
				data?.textColor,
				effectiveVerticalAlign(spec, data?.verticalAlign),
				spec,
			)
			this.overlay.place(
				{
					id: outline.id,
					x: outline.x,
					y: outline.y,
					w: outline.w,
					h: outline.h,
					textBox: this.textBoxOf(data, shapeDef),
					angle: outline.angle,
					centre: this.labelCentre(data),
				},
				delta.camera,
			)
		}
	}

	/** The point of the label of a connector, where its editor is centred; none for a shape. */
	private labelCentre(data: Shape | undefined): { x: number; y: number } | undefined {
		return data?.connector ? connector_label_point(data.connector) : undefined
	}

	/**
	 * Ends the edit session: the editor hands over the text it holds and the height it needs, and
	 * the core stores them and closes the mode.
	 */
	endEdit(): void {
		const editing = this.editing()
		if (editing === null) return
		// The name of a frame is applied as a blur of its field would (frames, design D7).
		if (this.scene.frameOf(editing)) {
			const read = this.frameNameReader
			this.frameNameReader = null
			if (read) this.finishFrameName(editing, read())
			else this.finishFrameName(editing, null)
			return
		}
		const { text, minHeight } = this.overlay.commit()
		this.send({ type: 'commitText', text, minHeight, t: performance.now() })
	}

	/**
	 * The text box the page lays the text of a shape out in: a marker ignores the one it carries,
	 * since its name is below its ring (spec `base-marker`, `text-box`).
	 */
	private textBoxOf(
		data: Shape | undefined,
		def: ShapeDef | undefined,
	): { x: number; y: number; w: number; h: number } | undefined {
		if (!data || isMarker(def, data.w, data.h)) return undefined
		return data.textBox
	}

	/** How many Open commands have ended (answered, refused or canceled), for the test hook. */
	openCount(): number {
		return this.opens
	}

	private accept(name: string, result: OpenResult): void {
		if ('error' in result) {
			this.alert = result.error
			this.refusals = []
			// A window that was opened for a file the core refuses has drawn nothing yet, so
			// nothing was published: the full state of the untouched session goes out, and the
			// alert reaches the window that must say why the file is refused (spec
			// `desktop-shell`, "The window of an invalid file says why").
			this.emit(this.board.full_delta())
			return
		}
		this.alert = null
		this.refusals = []
		this.log.length = 0
		this.pressed = false
		this.fileName = name
		// The document is replaced: the blob URLs of the old assets are revoked and made again.
		this.imageUrls.clear()
		this.scene.apply(result.ok)
		this.syncEditor(result.ok)
		this.readLanguage()
		this.emit(result.ok)
		if ((result.ok.fit?.length ?? 0) > 0) this.fitTexts(result.ok)
		this.measureExtents(result.ok)
		this.measureFrameNames(result.ok)
		this.readProperties()
	}

	// ---------------------------------------------------------------- the export

	/** The page tells the gateway what the Export key does: open the dialog. */
	/** The context menu of the page, which a right click and Shift+F10 or the Menu key open. */
	setContextMenu(menu: ContextMenuHost | null): void {
		this.contextMenu = menu
	}

	/**
	 * Opens the context menu over the selection, from the keyboard (design D8): at the centre of
	 * the box of the selection on the screen. Nothing without a selection, during a gesture or with
	 * a text open.
	 */
	private openContextMenuOverSelection(): void {
		const delta = this.lastDelta
		const outlines = delta?.selection ?? []
		if (!delta || outlines.length === 0 || this.pressed || this.editing() !== null) return
		if (delta.dragging || delta.resizing || delta.brush) return
		const boxes = outlines.map((o) => screenAnchor(o, delta.camera))
		const left = Math.min(...boxes.map((b) => b.x))
		const top = Math.min(...boxes.map((b) => b.y))
		const right = Math.max(...boxes.map((b) => b.x + b.w))
		const bottom = Math.max(...boxes.map((b) => b.y + b.h))
		const at = { x: (left + right) / 2, y: (top + bottom) / 2 }
		this.menuAt = at
		this.contextMenu?.open(this.toClient(at), 'selection')
	}

	/** A guest or a reader of an online board never gets the board as a file (change
	 * `online-import-export`, design D5): Save and Save As do nothing. */
	private saveRefused = false

	setSaveRefused(refused: boolean): void {
		this.saveRefused = refused
	}

	setExportOpener(open: (() => void) | null): void {
		this.exportOpener = open
	}

	setPresentOpener(open: ((from: 'first' | 'here') => void) | null): void {
		this.presentOpener = open
	}

	/** The slides of the sequence, in order, as the core sent them last (change `presentation-mode`). */
	presentationSlides(): readonly SlideInfo[] {
		return this.slides
	}

	/** The transition of the presentation, as the last delta gave it (spec `presentation`). */
	transition(): Transition {
		return this.lastDelta?.transition === 'cut' ? 'cut' : 'animated'
	}

	/** The selected shapes, as the core holds them. */
	selection(): string[] {
		return this.board.selection()
	}

	/**
	 * The view of a running presentation, or null to give the board back to the camera of the core
	 * (change `presentation-mode`, design D1): no input, nothing recorded.
	 */
	setViewOverride(view: Camera | null): void {
		this.presenting = view !== null
		this.scene.setViewOverride(view)
	}

	/** The part of the document the editor camera shows on the board, in document units. */
	visibleBox(): Box {
		const c = this.board.camera()
		const r = this.root.getBoundingClientRect()
		return { x: c.x, y: c.y, w: r.width / c.zoom, h: r.height / c.zoom }
	}

	/**
	 * What the Export dialog needs when it opens (spec `export`): the box of the drawing, the
	 * choices it starts from, and nothing when the document holds no shape. The text edit has
	 * ended before, as for Save. The box is measured on the drawn groups, the choices come from
	 * the document and, for a document with none, from the grid setting of the moment (design D9).
	 */
	exportInfo(frameId?: string): ExportInfo | null {
		this.endEdit()
		// Nothing to export on any page: no dialog. An empty current page opens it with no box, so
		// that the other pages can be exported (change `export-empty-page`, design D2).
		if (!this.lastDelta?.exportable) return null
		const parts = this.scene.exportParts()
		const box = boxOfParts(parts)
		const recorded = this.board.export_settings()
		const frames = this.scene
			.framesInOrder()
			.map((f) => ({ id: f.id, name: f.name ?? '', box: frameBox(f) }))
		const selection = this.lastDelta?.selection.map((o) => o.id) ?? []
		const selectionBox = boxOfParts(partsOfIds(parts, selectionIds(selection, this.scopeShapes())))
		const selectedFrame = selection.find((id) => frames.some((f) => f.id === id)) ?? null
		return {
			box,
			initial: initialChoices(recorded, this.lastDelta?.grid ?? false),
			selectionBox,
			frames,
			selectedFrame,
			scope: frameId !== undefined && frames.some((f) => f.id === frameId) ? 'frame' : 'page',
			frameId: frameId ?? null,
			slides: this.slides.length,
			pdf: this.host.exportPdf !== undefined,
		}
	}

	/** The shapes of the page as the scopes read them (design D12): ids, parents, frames. */
	private scopeShapes(): ScopeShape[] {
		return this.board.document().shapes.map((s) => ({
			id: s.id,
			parent: s.parent ?? undefined,
			frame: this.definitions.find((d) => d.key === s.kind)?.frame !== undefined,
		}))
	}

	/** What a single file of a scope reads from the board (design D12 of `frames`). */
	private scopedSource(scope: ExportScope): ExportSource | null {
		if (scope.type === 'presentation') return null
		const source = this.exportSource()
		if (scope.type === 'selection') {
			const selection = scope.ids ?? this.lastDelta?.selection.map((o) => o.id) ?? []
			const ids = selectionIds(selection, this.scopeShapes())
			return { ...source, parts: partsOfIds(source.parts, ids) }
		}
		if (scope.type === 'frame') {
			const shape = this.scene.framesInOrder().find((f) => f.id === scope.frameId)
			if (!shape) return null
			const rect = frameBox(shape)
			return { ...source, parts: frameParts(source.parts, rect), box: rect, clip: rect }
		}
		return source
	}

	/**
	 * Builds the file of the chosen format from the drawing of the board and gives it to the host
	 * under the suggested name (spec `export`). The page builds the bytes and the host only writes
	 * them. The choices are recorded in the document (no undo step) only when the host wrote the
	 * file and one of the four values differs from the one the dialog started with; a canceled
	 * dialog or a failed write leaves the document as it was. Answers what happened.
	 */
	async exportFile(
		dialogChoices: DialogChoices,
		started: Choices,
		allPages = false,
		scope: ExportScope = { type: 'page' },
	): Promise<ExportAnswer> {
		if (dialogChoices.format === 'pdf') return this.exportPdf(dialogChoices, started, scope)
		const choices: Choices = { ...dialogChoices, format: dialogChoices.format }
		if (allPages && scope.type === 'page') return this.exportAllPages(choices, started)
		// The file of a frame is named after the document and the frame (design D12).
		const frameName =
			scope.type === 'frame'
				? this.scene.framesInOrder().find((f) => f.id === scope.frameId)?.name
				: undefined
		const name = exportFileName(
			{
				title: this.props.title,
				file: this.fileName ?? undefined,
				...(frameName ? { extra: frameName } : {}),
			},
			choices.format,
		)
		let saved: { name: string } | null
		try {
			// The dialog exports the presentation as a PDF only.
			if (scope.type === 'presentation') throw new Error('There is nothing to export')
			const built = await this.buildScope(scope, choices)
			const bytes = 'files' in built ? built.files[0] : undefined
			if (!bytes) throw new Error('There is nothing to export')
			saved = await this.host.saveExport({ name, bytes }, choices.format)
		} catch (error) {
			if (error instanceof TooLargeError) return 'tooLarge'
			return this.exportFailed(name)
		}
		if (!saved) return 'canceled'
		return this.exportWritten(started, choices)
	}

	/**
	 * A PDF of a scope (spec `export`, "A PDF holds the pages of its scope, drawn as the SVG export
	 * draws them"; change `presentation-pdf`, design D5): the SVG that an SVG export of the scope
	 * gives, with the Background and the Grid of the dialog, on a page of the size of its scope
	 * (the frame ratio for a frame, the box otherwise), given to the host with the name of the
	 * export. The host prints and writes it; the choices are recorded with the started format in
	 * place of PDF (design D7).
	 */
	private async exportPdf(
		choices: DialogChoices,
		started: Choices,
		scope: ExportScope,
	): Promise<ExportAnswer> {
		const frameName =
			scope.type === 'frame'
				? this.scene.framesInOrder().find((f) => f.id === scope.frameId)?.name
				: undefined
		// The presentation adds a fixed part, the same in every language (design D8).
		const extra = scope.type === 'presentation' ? PRESENTATION_PART : frameName
		const name = exportFileName(
			{ title: this.props.title, file: this.fileName ?? undefined, ...(extra ? { extra } : {}) },
			'pdf',
		)
		let saved: { name: string } | null
		try {
			const exportPdf = this.host.exportPdf?.bind(this.host)
			if (!exportPdf) throw new Error('There is nothing to export')
			const built = await this.buildScope(scope, choices)
			const pages = 'pages' in built ? built.pages : []
			saved = await exportPdf(pages, name)
		} catch {
			return this.exportFailed(name)
		}
		if (!saved) return 'canceled'
		return this.exportWritten(started, recordedChoices(started, choices))
	}

	/**
	 * The files of a scope with the choices of the dialog (change `agent-render`, design D6), the one
	 * builder of the Export dialog and of a render: the PNG or SVG bytes of the scope, one per slide
	 * for the presentation; or, for a PDF, the SVG that an SVG export of the scope gives, with the
	 * Background and the Grid of the choices, on a page of the size of its scope (the frame ratio for
	 * a frame or a slide, the box otherwise). Every snapshot is taken before anything is built
	 * (design D5 of `presentation-pdf`). Throws when the scope holds nothing, and a `TooLargeError`
	 * for a PNG over the limits.
	 */
	private async buildScope(
		scope: ExportScope,
		choices: DialogChoices,
	): Promise<{ files: Uint8Array[] } | { pages: PdfPage[] }> {
		const format = choices.format === 'pdf' ? 'svg' : choices.format
		const snapshots =
			scope.type === 'presentation'
				? this.snapshotSlides(format)
				: this.snapshotScope(scope, format)
		if (snapshots.length === 0) throw new Error('There is nothing to export')
		const built: Choices = { ...choices, format }
		if (choices.format !== 'pdf') {
			const files: Uint8Array[] = []
			for (const snapshot of snapshots) files.push(await buildFromSnapshot(snapshot, built))
			return { files }
		}
		const framed = scope.type === 'frame' || scope.type === 'presentation'
		const pages: PdfPage[] = []
		for (const snapshot of snapshots) {
			const svg = new TextDecoder().decode(await buildFromSnapshot(snapshot, built))
			const size = framed ? framePageSize(this.frameRatio()) : boxPageSize(snapshot.box)
			pages.push({ svg, ...size })
		}
		return { pages }
	}

	/**
	 * The files of a render (change `agent-render`, design D6): the target of the job is entered
	 * with the normal `switchPage` and built by the builder of the Export dialog, with the choices
	 * the dialog starts with (`initialChoices`, as `exportInfo` reads them) and the format of the job.
	 * Nothing is recorded and nothing is saved.
	 */
	async buildRender(job: RenderJob): Promise<RenderResult> {
		const { target } = job
		// The page to enter and the scope of the Export dialog that draws the target: a page is its
		// Whole drawing, a frame the Frame scope, elements the Selection scope given by their ids
		// (nothing is selected).
		const located: { page: string | undefined; scope: ExportScope } | null =
			target.type === 'page'
				? {
						page: this.pages().some((p) => p.id === target.pageId) ? target.pageId : undefined,
						scope: { type: 'page' },
					}
				: target.type === 'frame'
					? {
							page: this.pageOf([target.frameId]),
							scope: { type: 'frame', frameId: target.frameId },
						}
					: target.type === 'selection'
						? { page: this.pageOf(target.ids), scope: { type: 'selection', ids: target.ids } }
						: // The presentation enters the page of each slide itself (`snapshotSlides`).
							{ page: this.currentPage(), scope: { type: 'presentation' } }
		if (!located?.page) return { ok: false, code: 'unknownTarget' }
		if (located.page !== this.currentPage()) {
			this.send({ type: 'switchPage', id: located.page, t: performance.now() })
		}
		const initial = initialChoices(this.board.export_settings(), this.lastDelta?.grid ?? false)
		// The scale and the Background of the job replace the ones the dialog starts with.
		const choices: DialogChoices = {
			...initial,
			format: job.format,
			...(job.scale === undefined ? {} : { scale: job.scale }),
			...(job.background === undefined ? {} : { background: job.background }),
		}
		try {
			const built = await this.buildScope(located.scope, choices)
			return 'files' in built
				? { ok: true, files: built.files.map((bytes) => ({ bytes })) }
				: { ok: true, pdf: built.pages }
		} catch (error) {
			return { ok: false, code: error instanceof TooLargeError ? 'tooLarge' : 'failed' }
		}
	}

	/** The page that holds every one of these shapes, or nothing when no page holds them all. */
	private pageOf(ids: readonly string[]): string | undefined {
		const doc = this.board.document()
		const current = this.currentPage()
		return this.pages()
			.map((p) => p.id)
			.find((id) => {
				const shapes =
					id === current ? doc.shapes : (doc.pages?.find((p) => p.id === id)?.shapes ?? [])
				return ids.every((wanted) => shapes.some((s) => s.id === wanted))
			})
	}

	/** The snapshot of one scope in a format, or none when it holds nothing. */
	private snapshotScope(scope: ExportScope, format: Choices['format']): ExportSnapshot[] {
		const source = this.scopedSource(scope)
		const snapshot = source ? snapshotExport(source, format) : null
		return snapshot ? [snapshot] : []
	}

	/**
	 * The SVG snapshot of every slide of the sequence, in its order, across the pages (spec `export`,
	 * "The Presentation scope gives one page per slide"; design D5): in one task with no `await`,
	 * the page of each slide is entered through the normal `switchPage`, the frame is read as the
	 * Frame scope reads it, and the page that was current is entered again at the end, as
	 * `snapshotPages` does. A frame that meets no shape gives a snapshot of its rectangle alone, so
	 * that its page holds the background and the grid.
	 */
	private snapshotSlides(format: Choices['format']): ExportSnapshot[] {
		const slides = [...this.slides]
		return this.readPages(
			slides.map((slide) => slide.page),
			(index) => {
				const slide = slides[index] as SlideInfo
				// The rectangle of the slide, as the sequence gives it: the frame may be outside the
				// view, where the board does not draw it.
				const rect = { x: slide.x, y: slide.y, w: slide.w, h: slide.h }
				const source = this.exportSource()
				const parts = frameParts(source.parts, rect)
				const snapshot = snapshotExport({ ...source, parts, box: rect, clip: rect }, format)
				return (
					snapshot ?? {
						box: rect,
						clip: rect,
						shadowFilter: undefined,
						layers: [{ type: 'svg', groups: [], fontKeys: [], shadow: false }],
						...this.pageBackground(),
					}
				)
			},
		)
	}

	/**
	 * Reads the board on a list of pages, in order, in one task with no `await` (design D1 of
	 * `pages-export`): each page is entered through the normal `switchPage` when it is not current,
	 * so that the scene draws it as it would on display, and the page that was current is entered
	 * again at the end. Nothing is painted in between.
	 */
	private readPages<T>(pageIds: readonly string[], read: (index: number) => T): T[] {
		const original = this.currentPage()
		// The page switches of the read reach no `onDelta` listener (change `board-thumbnails`,
		// design D1b): an online page sends no selection and no followed page for them, and the page
		// and selection at the end are those of the start.
		this.quiet = true
		try {
			const results = pageIds.map((id, index) => {
				if (id !== this.currentPage()) this.send({ type: 'switchPage', id, t: performance.now() })
				return read(index)
			})
			if (this.currentPage() !== original) {
				this.send({ type: 'switchPage', id: original, t: performance.now() })
			}
			return results
		} finally {
			this.quiet = false
		}
	}

	/** True while `readPages` reads another page: its deltas reach no listener (design D1b). */
	private quiet = false

	/**
	 * A signature of the first page in saved order (change `board-thumbnails`, design D1): its id,
	 * its background and its shapes as the document holds them, so that a reorder, a background
	 * or an edit of the first page changes it, and a change of another page leaves it as it was.
	 */
	firstPageKey(): string {
		const first = this.pages()[0]
		if (!first) return ''
		const doc = this.board.document()
		const shapes =
			first.id === this.currentPage()
				? doc.shapes
				: (doc.pages?.find((p) => p.id === first.id)?.shapes ?? [])
		return JSON.stringify([first.id, first.background ?? null, shapes])
	}

	/**
	 * The PNG of the preview of the first page (design D1), `null` for a first page with no shape,
	 * `undefined` (try later) while a gesture runs or a text is open. The snapshot is taken at once
	 * through `readPages`, which enters the first page and comes back in the same task.
	 */
	firstPageThumbnail(): Promise<Uint8Array | null | undefined> {
		if (this.pressed || this.editing() !== null) return Promise.resolve(undefined)
		const first = this.pages()[0]
		if (!first) return Promise.resolve(null)
		const [snapshot] = this.readPages([first.id], () => {
			const source = this.exportSource()
			const box = thumbnailBox(boxOfParts(source.parts))
			return box ? snapshotExport({ ...source, box }, 'png') : null
		})
		return snapshot ? buildThumbnail(snapshot) : Promise.resolve(null)
	}

	/** An export that could not be written: the alert names the file (spec `export`). */
	private exportFailed(name: string): 'failed' {
		this.alert = 'exportFailed'
		this.failedExport = name
		this.refusals = []
		this.blocked = null
		this.publish()
		return 'failed'
	}

	/**
	 * An export the host wrote: the choices are recorded when one of the four differs from the start.
	 * Recording the choices is a setting of the document: no history entry, no modified mark.
	 */
	private exportWritten(started: Choices, choices: Choices): 'written' {
		if (this.alert === 'exportFailed') this.alert = null
		if (shouldRecord(started, choices)) {
			this.send({ type: 'setExport', settings: choices, t: performance.now() })
		}
		this.publish()
		return 'written'
	}

	/**
	 * The export of every page, one file each (spec `export`, "The All pages checkbox exports every
	 * page, one file each"; change `pages-export`, design D1, D4, D5): one synchronous pass takes a
	 * snapshot of every page that holds a shape, the files are built from the snapshots, named after
	 * the document and the page, and given to the host in one call. The choices are recorded as for
	 * one file, when the host wrote them.
	 */
	private async exportAllPages(choices: Choices, started: Choices): Promise<ExportAnswer> {
		this.endEdit()
		const snapshots = this.snapshotPages(choices.format)
		// A PNG too large on any page stops the export before anything is built (design D5).
		if (choices.format === 'png') {
			const over = snapshots.find(
				(s) => checkSize(pixelSize(s.snapshot.box, choices.scale)) === 'tooLarge',
			)
			if (over) return { tooLargePage: over.page }
		}
		const names = exportFileNames(
			{ title: this.props.title, file: this.fileName ?? undefined },
			snapshots.map((s) => s.page),
			choices.format,
		)
		let answer: { written: string[]; failed: string | null } | null
		let building = names[0] ?? ''
		try {
			const files: { name: string; bytes: Uint8Array }[] = []
			for (const [index, { snapshot }] of snapshots.entries()) {
				building = names[index] ?? ''
				files.push({ name: building, bytes: await buildFromSnapshot(snapshot, choices) })
			}
			answer = await this.host.saveExports(files, choices.format)
		} catch (error) {
			if (error instanceof TooLargeError) return 'tooLarge'
			return this.exportFailed(building)
		}
		if (!answer) return 'canceled'
		// A write that failed stopped the set: the alert names that file, nothing is recorded.
		if (answer.failed !== null) return this.exportFailed(answer.failed)
		return this.exportWritten(started, choices)
	}

	/**
	 * The snapshot of every page that holds a shape, in page order, with the name of its page (design
	 * D1, D2): in one task with no `await`, each page is entered through the normal `switchPage`, so
	 * that the scene draws it, its legend and its measures as it would on display, and the page that
	 * was current is entered again at the end. Nothing is painted in between, the page control never
	 * shows another page, and each page keeps the camera and the selection it remembered.
	 */
	private snapshotPages(format: Choices['format']): { page: string; snapshot: ExportSnapshot }[] {
		const pages = this.pages()
		return this.readPages(
			pages.map((p) => p.id),
			(index) => ({
				page: pages[index]?.name ?? '',
				snapshot: snapshotExport(this.exportSource(), format),
			}),
		).filter((s): s is { page: string; snapshot: ExportSnapshot } => s.snapshot !== null)
	}

	/** What the export reads from the board for the page on display (design D1 of `pages-export`). */
	private exportSource(): ExportSource {
		return {
			parts: this.scene.exportParts(),
			shadowFilter: this.scene.exportShadowFilter(),
			assets: (id) => {
				const bytes = this.board.asset(id)
				return bytes ? { bytes, mime: sniffMime(bytes) } : undefined
			},
			pictureUrl: (id) => this.imageUrls.url(id),
			// The background of the page on display, which each pass of the export has entered
			// (change `page-background`, design D8).
			...this.pageBackground(),
		}
	}

	/** The background color of the current page, absent for the default. */
	private pageBackground(): { backgroundColor?: string } {
		const color = this.pages().find((p) => p.id === this.currentPage())?.background
		return color ? { backgroundColor: color } : {}
	}

	// ---------------------------------------------------------------- the properties of the document

	/** The properties of the dialog, as the core holds them (spec `document-properties`, design D3). */
	properties(): DocumentProperties {
		return this.props
	}

	/**
	 * Writes the three properties of the document (spec `document-properties`, design D3): one
	 * input, one Apply, no history entry and no `UiState` field. A field the page left empty is
	 * absent, so the document never invents a title, an author or a description. The window title
	 * then follows the title of the document, through the host.
	 */
	setProperties(properties: { title?: string; author?: string; description?: string }): void {
		this.send({
			type: 'setDocumentProperties',
			title: properties.title,
			author: properties.author,
			description: properties.description,
			t: performance.now(),
		})
		this.readProperties()
	}

	/** The text sizes of the document (change `text-size-defaults`). */
	textSizes(): TextSizes {
		return this.scene.currentTextSizes()
	}

	/** The filled slots of the document colours, in slot order (change `document-colors`). */
	documentColors(): DocumentColor[] {
		return this.board.document_colors().colors
	}

	/**
	 * Writes the six slots of the document colours as the Properties dialog leaves them (change
	 * `document-colors`, design D3): one input, one undo step in the core with every shape of every
	 * page that follows a changed slot; none when nothing changed.
	 */
	setDocumentColors(colors: DocumentColor[]): void {
		this.send({ type: 'setDocumentColors', colors, t: performance.now() })
	}

	/**
	 * Writes the undoable part of an Apply of the Properties dialog (change `text-size-defaults`,
	 * design D6): the document colours and the text sizes it changed, as one input and one undo step
	 * in the core. Every Post-it and free text of every page whose family changes size and that holds
	 * no size of its own is measured here at its new size, from the data of the document, because
	 * the core has no layout. Nothing is sent when neither part changed.
	 */
	applyDocumentStyle(style: { colors?: DocumentColor[]; textSizes?: TextSizes }): void {
		const { colors, textSizes } = style
		if (colors === undefined && textSizes === undefined) return
		const heights: { id: string; minHeight: number }[] = []
		if (textSizes !== undefined) {
			const before = this.scene.currentTextSizes()
			const document = this.board.document()
			const current = this.currentPage()
			const shapes = [
				...document.shapes,
				...(document.pages ?? []).filter((p) => p.id !== current).flatMap((p) => p.shapes ?? []),
			]
			for (const shape of shapes) {
				if (shape.fontSize != null) continue
				const def = this.definitions.find((d) => d.key === shape.kind)
				if (documentFamilySize(before, def, shape) === documentFamilySize(textSizes, def, shape))
					continue
				const minHeight = this.scene.neededHeightWith(shape, textSizes)
				if (minHeight !== undefined) heights.push({ id: shape.id, minHeight })
			}
		}
		this.send({ type: 'applyDocumentStyle', colors, textSizes, heights, t: performance.now() })
	}

	/**
	 * The codec of a text: the three functions of the core the editor of a description reads and
	 * writes with. The page's text modules get them from here and import types only (layering).
	 */
	textCodec(): TextCodec {
		return {
			read: read_text,
			write: write_text,
			linkAddress: link_address,
			pastedPlain: pasted_plain_structure,
			isMarkedCopy: is_marked_copy,
		}
	}

	/** Reads the properties from the core and gives the title to the host. */
	/** The frame ratio of the document, 16:9 when it records none (spec `frames`, design D11). */
	frameRatio(): FrameRatio {
		return this.board.document().settings?.frameRatio ?? '16:9'
	}

	/**
	 * Writes the frame ratio of the document (design D11): one input, a setting like the switches,
	 * never an undo step; the core re-fits every frame.
	 */
	setFrameRatio(ratio: FrameRatio): void {
		this.send({ type: 'setFrameRatio', ratio, t: performance.now() })
	}

	private readProperties(): void {
		this.props = this.board.properties()
		this.host.setDocumentTitle(this.props.title ?? null)
	}

	// ---------------------------------------------------------------- the language of the document

	/**
	 * A menu command that has no key (spec `desktop-shell`, "A menu command with no key reaches the
	 * page through a typed command channel"). The switch is exhaustive on the union, so a new
	 * command is a compile error until it is handled here. A modal dialog owns the window, as for
	 * the keyboard: a command that arrives while one is open changes nothing.
	 */
	command(command: HostCommand): void {
		if (modalDialogOpen()) return
		switch (command.name) {
			case 'setLanguage':
				this.setLanguage(command.language)
				return
			case 'stepPage':
				// The View menu acts whatever has the focus: an open text ends first (switchPage).
				this.stepPage(command.direction)
				return
			case 'present':
				// The presentation ends an open text itself when it starts (change `presentation-mode`).
				this.presentOpener?.(command.from)
				return
		}
	}

	/**
	 * A change of the language of the document (the Properties dialog and the View menu end here):
	 * one input, then a read of what the document holds. A change of
	 * language is not an undo step (spec `undo-redo`); it leaves the shapes, the settings, the
	 * selection, the armed tool, the camera and an open text as they are.
	 */
	setLanguage(language: Language): void {
		this.send({ type: 'setDocumentLanguage', language, t: performance.now() })
		this.readLanguage()
		this.publish()
	}

	/**
	 * Reads the language of the document, resolves the language of the window (English when the
	 * document records none), and gives the shell the **stored** language: a window whose document
	 * records none must tell it "none", because the shell's fallback is English too (design D3).
	 */
	/** True when the document records another language than the one last read. */
	private languageChanged(): boolean {
		const stored = this.board.language()
		return (isLanguage(stored) ? stored : null) !== this.storedLanguage
	}

	private readLanguage(): void {
		const stored = this.board.language()
		this.storedLanguage = isLanguage(stored) ? stored : null
		this.language = this.storedLanguage ?? DEFAULT_LANGUAGE
		this.scene.setLanguage(this.language)
		this.host.setDocumentLanguage(this.storedLanguage)
	}

	/** The commands of the avatar toolbar: each is one input, and the core makes the history entry. */
	setAvatarFace(face: string): void {
		this.send({ type: 'setAvatarFace', face, t: performance.now() })
	}

	setAvatarLead(lead: boolean): void {
		this.send({ type: 'setAvatarLead', lead, t: performance.now() })
	}

	/** The commands of the Base toolbar: each is one input, and the core makes the history entry. */
	setBaseKind(kind: string): void {
		this.send({ type: 'setBaseKind', kind, t: performance.now() })
	}

	/** The marker button, first state: the selected Base becomes a 64 by 64 marker (design D6). */
	reduceToMarker(): void {
		this.send({ type: 'reduceToMarker', t: performance.now() })
	}

	/** The marker button, second state: the marker takes the default size of its kind back. */
	enlargeBase(): void {
		this.send({ type: 'enlargeBase', t: performance.now() })
	}

	/**
	 * The fill of the only selected shape whose kind takes one from the shape (spec `post-it`,
	 * base-toolbar): the fill of a Base and the colour of a Post-it. `undefined` gives the shape
	 * back its default (no fill for a Base, the yellow of its kind for a Post-it).
	 */
	setFill(fill: string | undefined): void {
		this.send({ type: 'setFill', fill, t: performance.now() })
	}

	/**
	 * The type of the only selected Turf (spec `shape-toolbar`, palette-reorg design D5 and D6): the
	 * Turf toolbar sends the key of a Turf type, and the core changes the kind in place as one
	 * history entry. Choosing a type on the old `turf` kind converts it.
	 */
	setTurfKind(kind: string): void {
		this.send({ type: 'setTurfKind', kind, t: performance.now() })
	}

	/**
	 * The type of the only selected star (spec `investment-stars`, design D5): the star toolbar
	 * sends the key of a star kind, and the core changes the kind in place as one history entry.
	 */
	setStarKind(kind: string): void {
		this.send({ type: 'setStarKind', kind, t: performance.now() })
	}

	/**
	 * The type of the only selected Teaming Option stamp (spec `teaming-options`, design D5): the
	 * team toolbar sends the key of a team kind, and the core changes the kind in place as one
	 * history entry (none for the kind the stamp already has).
	 */
	setTeamKind(kind: string): void {
		this.send({ type: 'setTeamKind', kind, t: performance.now() })
	}

	/**
	 * The number of a lifecycle badge (spec `lifecycle-badges`, design D3): the badge toolbar sends
	 * the id and a number of 1 or more, and the core changes the number in place as one history
	 * entry (none for the number the badge already has).
	 */
	setBadgeNumber(id: string, number: number): void {
		this.send({ type: 'setBadgeNumber', id, number, t: performance.now() })
	}

	/**
	 * The disc colour of the only selected shape whose kind has a pictogram: the sub-menu of the
	 * Base toolbar and of the shape toolbar send it. `undefined` is the default white.
	 */
	setIconFill(fill: string | undefined, slot?: number): void {
		this.send({ type: 'setIconFill', fill, slot, t: performance.now() })
	}

	/**
	 * The font of the only selected shape whose kind carries text: the font sub-menu of every
	 * toolbar and of the open text sends it, `undefined` being the system font. The page measured
	 * the height the text needs in that font and hands it over as data, because the core has no
	 * layout; while a text is open the editor owns the live height, so nothing is measured here.
	 */
	setFont(font: string | undefined): void {
		const outline = this.lastDelta?.selection[0]
		const id = outline?.id
		const minHeight =
			id && this.editing() === null ? (this.scene.neededHeight(id, outline.w) ?? 0) : 0
		this.send({ type: 'setFont', font, minHeight, t: performance.now() })
	}

	/**
	 * The text size of the selected elements that carry text (spec `text-style`, change
	 * `text-size`, design D6): the target of each element from its own size or the size it is
	 * drawn at, and the height its text needs at that size, measured here because the core has no
	 * layout. While a text is open the editor owns the live height, so nothing is measured. One
	 * command; the core makes the one history entry, none when nothing changes.
	 */
	setTextSize(gesture: TextSizeGesture): void {
		const editing = this.editing()
		const outlines = this.lastDelta?.selection ?? []
		const ids = editing !== null ? [editing] : outlines.map((o) => o.id)
		const items = this.textSizeItems(ids)
		if (items.length === 0) return
		const changes = textSizeTargets(items, gesture).map(({ id, size }) => {
			const width = outlines.find((o) => o.id === id)?.w ?? this.scene.dataOf(id)?.w ?? 0
			const minHeight = editing === null ? (this.scene.neededHeightAt(id, width, size) ?? 0) : 0
			return { id, size, minHeight }
		})
		this.send({ type: 'setTextSize', changes, t: performance.now() })
	}

	/** The elements among `ids` that carry text, with their own size and the size they are drawn at. */
	private textSizeItems(ids: readonly string[]) {
		return ids.flatMap((id) => {
			const effective = this.scene.textSizeOf(id)
			if (effective === undefined) return []
			return [{ id, value: this.scene.dataOf(id)?.fontSize, effective }]
		})
	}

	/** What the text size control shows for the elements among `ids` that carry text. */
	textSizeShown(ids: readonly string[]): ShownTextSize {
		const items = this.textSizeItems(ids)
		return shownTextSize(
			items.map((i) => i.value),
			items.map((i) => i.effective),
		)
	}

	/**
	 * The text colour of the only selected shape whose kind carries text: `undefined` is Automatic,
	 * the colour of its kind. A colour never changes a height.
	 */
	setTextColor(color: string | undefined, slot?: number): void {
		this.send({ type: 'setTextColor', color, slot, t: performance.now() })
	}

	/**
	 * The vertical alignment of the label of the only selected shape whose kind offers one: the
	 * button of the open text toolbar sends it. One history entry in the core, none for the
	 * alignment the shape already has (spec `text-style`, `undo-redo`).
	 */
	setVerticalAlign(value: VerticalAlign): void {
		this.send({ type: 'setVerticalAlign', value, t: performance.now() })
	}

	/**
	 * The commands of the composition palette: each is one input, and the core makes the one
	 * history entry (selection-composition, design D8). The page measures the height the text of
	 * every selected Post-it or free text needs at its current width and hands it over as data,
	 * because the core has no layout (design D4).
	 */
	compose(command: ComposeCommand): void {
		const textMins: { id: string; width: number; minHeight: number }[] = []
		for (const o of this.lastDelta?.selection ?? []) {
			const minHeight = this.scene.neededHeight(o.id, o.w)
			if (minHeight !== undefined) textMins.push({ id: o.id, width: o.w, minHeight })
		}
		this.send({ type: 'compose', command, textMins, t: performance.now() })
	}

	/**
	 * Which of the four commands of the free stack would change the order for the selection
	 * (`stacking-order`, design D6): the context menu asks when it opens.
	 */
	stackCommands(): StackCommands {
		return this.board.stack_commands()
	}

	/**
	 * One command of the free stack (`stacking-order`, design D4): its key and the item of the
	 * context menu send it. One input; the core makes the one history entry, or none.
	 */
	arrange(command: StackCommand): void {
		this.send({ type: 'arrange', command, t: performance.now() })
	}

	/** Takes back the last gesture, as Cmd/Ctrl+Z does (change `mobile-touch`, design D4, D8). */
	undo(): void {
		this.send({ type: 'undo', t: performance.now() })
	}

	/** Replays the gesture taken back, as Cmd/Ctrl+Shift+Z does (design D4, D8). */
	redo(): void {
		this.send({ type: 'redo', t: performance.now() })
	}

	/** What Enter does: opens the name of the selected avatar. */
	editSelection(): void {
		this.send({ type: 'editSelection', t: performance.now() })
	}

	/**
	 * Select all as the shortcut runs it (change `board-context-menu`, design D4): the recorded key
	 * input of the accelerator with A, so that a replay and the history are those of the key.
	 */
	selectAll(): void {
		this.sendAccelerator('a')
	}

	/** Duplicate as the shortcut runs it: the recorded key input of the accelerator with D. */
	duplicate(): void {
		this.sendAccelerator('d')
	}

	/** The key input the accelerator with a letter sends, pressed on the board. */
	private sendAccelerator(key: string): void {
		const mods = { shift: false, alt: false, ctrl: !IS_MAC, meta: IS_MAC, accel: true }
		this.send({ type: 'keyDown', key, mods, t: performance.now() })
	}

	/** What the Delete key does. */
	deleteSelection(): void {
		this.send({ type: 'deleteSelection', t: performance.now() })
	}

	/** The reset button of a text box: the core removes the field, one history entry. */
	resetTextBox(): void {
		this.send({ type: 'resetTextBox', t: performance.now() })
	}

	/**
	 * One choice of the shape style bar, for every selected free shape (spec `shapes`, shape-style
	 * design D2): the core applies it as one history entry, the default of a kind removing the
	 * field. A `preview` is a value of the corner radius slider while it is dragged: drawn at once
	 * with no entry, the commit at the release making the one entry of the drag (design D3).
	 */
	setShapeStyle(change: StyleChange, preview = false, slot?: number): void {
		this.send({ type: 'setShapeStyle', change, preview, slot, t: performance.now() })
	}

	/**
	 * One choice of the connector style bar, for every selected connector (spec `connectors`,
	 * connector-style design D4): the core applies it as one history entry, the default removing
	 * the field, and routes the connector again for a path.
	 */
	setConnectorStyle(change: ConnectorStyleChange, slot?: number): void {
		this.send({ type: 'setConnectorStyle', change, slot, t: performance.now() })
	}

	/**
	 * Reset path of the connector style bar (change `edit-bezier-connectors`, design D7): every
	 * selected connector drops its manual path, one history entry.
	 */
	resetPath(): void {
		this.send({ type: 'resetPath', t: performance.now() })
	}

	/** The Group command: Cmd+G / Ctrl+G and the Group button. One input, one history entry. */
	groupSelection(): void {
		this.send({ type: 'groupUnits', t: performance.now() })
	}

	/** The Ungroup command: Cmd+Shift+G / Ctrl+Shift+G and the Ungroup button. */
	ungroupSelection(): void {
		this.send({ type: 'ungroupUnits', t: performance.now() })
	}

	/**
	 * The lock command on the selection (change `shape-lock`, design D3): with no value it locks the
	 * selection when it holds an unlocked element and unlocks it otherwise, as the shortcut does.
	 * One input; the core makes the one history entry, or none.
	 */
	setLocked(locked?: boolean): void {
		this.send({ type: 'setLocked', locked, t: performance.now() })
	}

	/**
	 * The Legend button (spec `legend`): inserts the legend at the center of the visible board, or
	 * selects the one the document holds and centers the view on it. A text still being typed is
	 * closed first, as a press on any other control of the palette does. The core owns the rule;
	 * the page knows the size of the board area and hands it over, as `setCamera` does.
	 */
	showLegend(): void {
		this.endEdit()
		const r = this.root.getBoundingClientRect()
		this.send({ type: 'showLegend', width: r.width, height: r.height, t: performance.now() })
	}

	// ---------------------------------------------------------------- pages (change `pages-model`)

	/** The pages of the document, in order, as the last delta listed them (design D9). */
	pages(): PageInfo[] {
		return this.lastDelta?.pages ?? []
	}

	/** The id of the current page. */
	currentPage(): string {
		return this.lastDelta?.page ?? ''
	}

	/**
	 * Does a page hold any shape, the legend and pictures included (change `pages-ui`, design D3)?
	 * Read from the document when a deletion is asked: the current page's shapes are the flat list,
	 * the other pages keep their own.
	 */
	pageHoldsShapes(id: string): boolean {
		const document = this.board.document()
		if (id === this.currentPage()) return document.shapes.length > 0
		return (document.pages?.find((p) => p.id === id)?.shapes?.length ?? 0) > 0
	}

	/**
	 * The six operations on the pages (spec `pages`): each one input, recorded like the others. A
	 * text still being typed is closed first, as a press on any other control does: the core ignores
	 * them while a text is open.
	 */
	createPage(name?: string): void {
		this.endEdit()
		this.send({ type: 'createPage', name, t: performance.now() })
	}

	renamePage(id: string, name: string): void {
		this.endEdit()
		this.send({ type: 'renamePage', id, name, t: performance.now() })
	}

	deletePage(id: string): void {
		this.endEdit()
		this.send({ type: 'deletePage', id, t: performance.now() })
	}

	/**
	 * Inserts the page template `bytes` as a new page at the end of the list (change
	 * `insert-page-template`, design D3): the core takes it in, each image it shows is sent to the
	 * board as an image import does, then the page is appended as one undo step. `null` when it is
	 * inserted, otherwise the code of the refusal.
	 */
	async insertTemplate(bytes: Uint8Array): Promise<string | null> {
		this.endEdit()
		const taken: TemplateTaken = this.board.take_template(bytes)
		if ('error' in taken) return taken.error
		const { assets, fresh } = taken.ok
		for (const id of assets) {
			const refused = await this.share(id)
			if (refused !== null) {
				this.board.discard_taken_template(fresh)
				return refused
			}
		}
		this.send({ type: 'insertTemplatePage', t: performance.now() })
		return null
	}

	duplicatePage(id: string, name?: string): void {
		this.endEdit()
		this.send({ type: 'duplicatePage', id, name, t: performance.now() })
	}

	reorderPage(id: string, index: number): void {
		this.endEdit()
		this.send({ type: 'reorderPage', id, index, t: performance.now() })
	}

	/**
	 * Sets the background of the page `id` from its background dialog (change `page-background`,
	 * design D2): a slot of the document colors, a hex already checked by the page, or the default.
	 * One undo step in the core; none when the page already has it.
	 */
	setPageBackground(id: string, choice: { slot: number } | { color: string } | 'default'): void {
		this.endEdit()
		this.send({
			type: 'setPageBackground',
			page: id,
			...(choice === 'default' ? {} : choice),
			t: performance.now(),
		})
	}

	/**
	 * Shows or hides the family `family` in the column `column` of the tool set of the page `id`,
	 * from its Tools dialog (change `page-tool-sets`, design D2): one input, one undo step in the
	 * core that belongs to that page; none when it changes nothing.
	 */
	setPageTools(id: string, column: ToolColumn, family: ToolFamily, shown: boolean): void {
		this.endEdit()
		this.send({ type: 'setPageTools', page: id, column, family, shown, t: performance.now() })
	}

	/**
	 * The column of the tool set this session follows (design D3): Owner, Participants, or none for
	 * a session offered no family. Session state, sent unrecorded like `setReadOnly`.
	 */
	setToolColumn(column: ToolColumn | null): void {
		this.send({ type: 'setToolColumn', column: column ?? undefined, t: 0 }, false)
	}

	switchPage(id: string): void {
		this.endEdit()
		this.send({ type: 'switchPage', id, t: performance.now() })
	}

	/**
	 * Moves the slide `id` to `index` of the sequence (change `presentation-sequence`, design D3):
	 * one input, one undo step that belongs to no page. A text still being typed ends first.
	 */
	reorderSlide(id: string, index: number): void {
		this.endEdit()
		this.send({ type: 'reorderSlide', id, index, t: performance.now() })
	}

	/**
	 * Sets the transition of the presentation (design D5): a setting of the document like the
	 * frame ratio, never an undo step.
	 */
	setTransition(transition: Transition): void {
		this.send({ type: 'setTransition', transition, t: performance.now() })
	}

	/**
	 * Renames the frame of a slide from the panel (change `presentation-sequence`, design D8): the
	 * `renameFrame` input of the frames, with its rules (trim, 80 characters, an empty name kept).
	 * The panel went to the slide first, so the frame is on the current page.
	 */
	renameSlide(id: string, name: string): void {
		this.endEdit()
		this.send({ type: 'renameFrame', id, name, t: performance.now() })
	}

	/**
	 * Goes to a slide (change `presentation-sequence`, design D7): its page becomes current and the
	 * camera frames its frame in `visible`, the part of the board the panels leave, in client
	 * pixels. Two inputs of session state, never a step. A text still being typed ends first.
	 */
	goToSlide(slide: SlideInfo, visible: Box): void {
		this.endEdit()
		if (slide.page !== this.currentPage()) {
			this.send({ type: 'switchPage', id: slide.page, t: performance.now() })
		}
		const r = this.root.getBoundingClientRect()
		const camera = slideCamera(
			slide,
			{ w: r.width, h: r.height },
			{ x: visible.x - r.left, y: visible.y - r.top, w: visible.w, h: visible.h },
		)
		this.send({
			type: 'setCamera',
			...camera,
			width: r.width,
			height: r.height,
			t: performance.now(),
		})
	}

	/**
	 * Switches to the page before or after the current one, as Page Up and Page Down and the View
	 * menu do (change `pages-ui`, design D6): nothing at the ends, no wrap.
	 */
	stepPage(direction: 'previous' | 'next'): void {
		const target = stepTarget(this.pages(), this.currentPage(), direction)
		if (target !== null) this.switchPage(target)
	}

	/** Arms the creation tool for a kind, or disarms it. The core owns the tool; this relays. */
	setTool(kind: string | null): void {
		// Choosing a creation tool leaves the Hand tool (change `hand-tool`, design D3).
		if (kind !== null) this.setHandTool(false)
		this.send({ type: 'setTool', kind: kind ?? undefined, t: performance.now() })
	}

	/**
	 * Zooms to a level about the centre of the visible board area: the page knows the area, the
	 * core computes the camera and keeps it in the recorded input stream (`zoomTo`).
	 */
	zoomTo(level: number): void {
		const r = this.root.getBoundingClientRect()
		this.send({ type: 'zoomTo', level, x: r.width / 2, y: r.height / 2, t: performance.now() })
	}

	/**
	 * One ten-point step of the zoom, as the plus and minus buttons and the zoom keys take it
	 * (change `zoom-shortcuts-fit`, design D3): about the centre of the visible board area, and
	 * nothing at a bound.
	 */
	zoomStep(direction: 1 | -1): void {
		const zoom = this.board.camera().zoom
		if (direction === 1 ? atZoomMax(zoom) : atZoomMin(zoom)) return
		this.zoomTo(stepZoom(zoom, direction))
	}

	/**
	 * Fits the content of the current page in the visible board area (change `zoom-shortcuts-fit`,
	 * design D4): every shape and connector of the page, an empty page giving 100 % about the
	 * origin. One recorded `setCamera` input: camera state, no undo step and no patch.
	 */
	fitContent(): void {
		const boxes = this.board.document().shapes.flatMap((s) => this.contentBoxes(s))
		this.fitTo(unionBox(boxes))
	}

	/**
	 * Fits the selection in the visible board area, as `fitContent` does the page; an empty
	 * selection does nothing, before any input.
	 */
	fitSelection(): void {
		const selection = this.lastDelta?.selection ?? []
		if (selection.length === 0) return
		const boxes = selection.flatMap((o) => {
			const data = this.scene.dataOf(o.id)
			return data ? this.contentBoxes(data) : [boundsOf(o)]
		})
		this.fitTo(unionBox(boxes))
	}

	/** The boxes a shape adds to a fit: its turned box, and the points of the route of a connector. */
	private contentBoxes(s: Shape): ZoomRect[] {
		const rotates = this.definitions.find((d) => d.key === s.kind)?.rotatable === true
		const boxes: ZoomRect[] = [boundsOf(rotates ? s : { x: s.x, y: s.y, w: s.w, h: s.h })]
		for (const [x, y] of s.connector?.points ?? []) boxes.push({ x, y, w: 0, h: 0 })
		return boxes
	}

	/** Places the camera on a fit of a box of the document (`null`: an empty page). */
	private fitTo(box: ZoomRect | null): void {
		const r = this.root.getBoundingClientRect()
		const { centerX, centerY, zoom } = fitCamera(box, { w: r.width, h: r.height })
		this.send({
			type: 'setCamera',
			centerX,
			centerY,
			zoom,
			width: r.width,
			height: r.height,
			t: performance.now(),
		})
	}

	subscribe(listener: (state: UiState) => void): () => void {
		this.listeners.add(listener)
		return () => this.listeners.delete(listener)
	}

	/** Calls `listener` with the delta of every input sent to the core (collab-spike, design D6). */
	onDelta(listener: (delta: Delta) => void): () => void {
		this.deltaListeners.add(listener)
		return () => this.deltaListeners.delete(listener)
	}

	/** The slides the core sent last (design D6): it sends them only when they change. */
	private slides: readonly SlideInfo[] = []

	private emit(delta: Delta): void {
		if (delta.slides) this.slides = delta.slides
		this.lastDelta = delta
		this.modified = delta.modified
		this.reportModified()
		this.publish()
	}

	/** One shape selected, whose kind carries a text (change `mobile-touch`, design D8). */
	private textSelected(delta: Delta): boolean {
		const [one, ...more] = delta.selection
		if (!one || more.length > 0) return false
		return this.definitions.find((d) => d.key === one.kind)?.text !== undefined
	}

	private lastFrameName: FrameNameSession | null = null
	private lastFrameBar: FrameSession | null = null

	/**
	 * The selection bar of a frame (design D13): exactly one selected shape, a frame, no gesture,
	 * nothing open. Anchored on the box of the frame in screen pixels.
	 */
	private frameSession(delta: Delta): FrameSession | null {
		const [o, ...rest] = delta.selection
		const isFrame = o && this.definitions.find((d) => d.key === o.kind)?.frame !== undefined
		if (
			!o ||
			rest.length > 0 ||
			!isFrame ||
			delta.dragging ||
			delta.resizing ||
			delta.brush ||
			delta.editing
		) {
			this.lastFrameBar = null
			return null
		}
		const c = delta.camera
		const anchor = {
			x: (o.x - c.x) * c.zoom,
			y: (o.y - c.y) * c.zoom,
			w: o.w * c.zoom,
			h: o.h * c.zoom,
		}
		const next: FrameSession = { id: o.id, anchor }
		const last = this.lastFrameBar
		if (last && JSON.stringify(last) === JSON.stringify(next)) return last
		this.lastFrameBar = next
		return next
	}
	/** Reads the text of the open name field of a frame (frames, design D7). */
	private frameNameReader: (() => string) | null = null

	setFrameNameReader(read: (() => string) | null): void {
		this.frameNameReader = read
	}

	/**
	 * The frame open for renaming (design D7): the core says which shape is open; a shape of a kind
	 * with the frame part opens the name field over its drawn name, in client pixels. The same object
	 * while nothing in it moved.
	 */
	private frameNameSession(delta: Delta): FrameNameSession | null {
		const id = delta.editing
		const shape = id ? this.scene.frameOf(id) : undefined
		if (!id || !shape) {
			this.lastFrameName = null
			return null
		}
		const r = this.root.getBoundingClientRect()
		const c = delta.camera
		const left = r.left + (shape.x - c.x) * c.zoom
		const top = r.top + (shape.y - c.y) * c.zoom - FRAME_FIELD_HEIGHT - 2
		const name = shape.name ?? ''
		const last = this.lastFrameName
		if (last && last.id === id && last.name === name && last.left === left && last.top === top)
			return last
		this.lastFrameName = { id, name, left, top }
		return this.lastFrameName
	}

	/**
	 * The name field of a frame closed (design D7): Enter or a blur rename it, one undo step when
	 * the name changes; Escape closes the field with nothing applied.
	 */
	finishFrameName(id: string, value: string | null): void {
		if (value === null)
			this.send({ type: 'commitText', text: '', minHeight: 0, t: performance.now() })
		else this.send({ type: 'renameFrame', id, name: value, t: performance.now() })
	}

	private lastSession: EditSession | null = null

	/** The session of the open text, the same object while nothing in it moved. */
	private session(delta: Delta): EditSession | null {
		const editor = this.overlay.current
		const o = delta.selection.find((s) => s.id === delta.editing)
		if (!editor || !o) {
			this.lastSession = null
			return null
		}
		const c = delta.camera
		// The formatting toolbar is anchored above the axis-aligned bounding box of the turned
		// outline, as every other toolbar is (spec `rotation`, design D7).
		const data = this.scene.dataOf(o.id)
		const def = this.definitions.find((d) => d.key === o.kind)
		// The label of a connector is anchored to the field of its open editor, centred on its
		// point (spec `rich-text`, connector-label design D9).
		const size = this.overlay.labelSize()
		const centre = size ? this.labelCentre(data) : undefined
		const anchor =
			size && centre
				? screenAnchor({ x: centre.x - size.w / 2, y: centre.y - size.h / 2, ...size }, c)
				: screenAnchor({ ...o, h: this.overlay.drawnHeight }, c)
		const short = def?.text?.shortToolbar === true
		const font = data?.font
		const textColor = data?.textColor
		const textColorSlot = data?.colorRefs?.textColor ?? undefined
		const automaticColor = def?.text?.color ?? '#1f1f1f'
		// The control is offered for a label of a kind that offers it, never for a plain name.
		const verticalAlign = this.overlay.plain
			? undefined
			: effectiveVerticalAlign(
					textSpecFor(def, data, this.scene.currentTextSizes()),
					data?.verticalAlign,
				)
		const textSize = this.textSizeShown([o.id])
		const last = this.lastSession
		if (
			last &&
			last.editor === editor &&
			sameShownSize(last.textSize, textSize) &&
			last.anchor.x === anchor.x &&
			last.anchor.y === anchor.y &&
			last.anchor.w === anchor.w &&
			last.anchor.h === anchor.h &&
			last.plain === this.overlay.plain &&
			last.short === short &&
			last.font === font &&
			last.textColor === textColor &&
			last.textColorSlot === textColorSlot &&
			last.automaticColor === automaticColor &&
			last.verticalAlign === verticalAlign
		)
			return last
		this.lastSession = {
			editor,
			anchor,
			plain: this.overlay.plain,
			short,
			font,
			textColor,
			textColorSlot,
			automaticColor,
			verticalAlign,
			textSize,
			linkAddress: link_address,
		}
		return this.lastSession
	}

	private lastAvatar: AvatarSession | null = null

	/**
	 * The avatar whose toolbar is shown: exactly one avatar is selected, nothing is being dragged
	 * and no text is open. The same object while nothing in it moved.
	 */
	private avatarSession(delta: Delta): AvatarSession | null {
		const [o, ...others] = delta.selection
		const spec = o && this.definitions.find((d) => d.key === o.kind)?.avatar
		if (!o || others.length > 0 || !spec || delta.dragging || delta.editing) {
			this.lastAvatar = null
			return null
		}
		const c = delta.camera
		const data = this.scene.dataOf(o.id)
		const face = data?.avatar?.face ?? spec.defaultFace
		const lead = data?.avatar?.lead === true
		const font = data?.font
		const textColor = data?.textColor
		const textColorSlot = data?.colorRefs?.textColor ?? undefined
		const textBox = data?.textBox !== undefined
		const automaticColor = this.definitions.find((d) => d.key === o.kind)?.text?.color ?? '#000000'
		const anchor = screenAnchor(o, c)
		const textSize = this.textSizeShown([o.id])
		const last = this.lastAvatar
		if (
			last &&
			last.id === o.id &&
			sameShownSize(last.textSize, textSize) &&
			last.face === face &&
			last.lead === lead &&
			last.font === font &&
			last.textColor === textColor &&
			last.textColorSlot === textColorSlot &&
			last.textBox === textBox &&
			last.automaticColor === automaticColor &&
			last.anchor.x === anchor.x &&
			last.anchor.y === anchor.y &&
			last.anchor.w === anchor.w &&
			last.anchor.h === anchor.h
		)
			return last
		this.lastAvatar = {
			id: o.id,
			textSize,
			face,
			lead,
			font,
			textColor,
			textColorSlot,
			textBox,
			automaticColor,
			anchor,
		}
		return this.lastAvatar
	}

	private lastBase: BaseSession | null = null
	/**
	 * The Base whose toolbar is shown (base-toolbar, design D3): exactly one shape is selected, its
	 * definition is of the Base family, no gesture runs (a drag, a brush, a resize) and no text is
	 * open. The same object while nothing in it moved, so the toolbar does not re-render on every
	 * frame.
	 */
	private baseSession(delta: Delta): BaseSession | null {
		const [o, ...others] = delta.selection
		const def = o && this.definitions.find((d) => d.key === o.kind)
		if (
			!o ||
			others.length > 0 ||
			def?.family !== 'base' ||
			delta.dragging ||
			delta.resizing ||
			delta.editing
		) {
			this.lastBase = null
			return null
		}
		const c = delta.camera
		const kind = o.kind
		const data = this.scene.dataOf(o.id)
		const fill = data?.fill
		const iconFill = data?.iconFill
		const iconFillSlot = data?.colorRefs?.iconFill ?? undefined
		const font = data?.font
		const textColor = data?.textColor
		const textColorSlot = data?.colorRefs?.textColor ?? undefined
		const marker = data !== undefined && isMarker(def, data.w, data.h)
		// A marker does not draw its text box: it offers no reset button (spec `text-box`).
		const textBox = data?.textBox !== undefined && !marker
		const markerCommand = delta.baseMarker
		const automaticColor = def?.text?.color ?? '#000000'
		const anchor = screenAnchor(o, c)
		const textSize = this.textSizeShown([o.id])
		const last = this.lastBase
		if (
			last &&
			last.id === o.id &&
			sameShownSize(last.textSize, textSize) &&
			last.kind === kind &&
			last.fill === fill &&
			last.iconFill === iconFill &&
			last.iconFillSlot === iconFillSlot &&
			last.font === font &&
			last.textColor === textColor &&
			last.textColorSlot === textColorSlot &&
			last.textBox === textBox &&
			last.marker === marker &&
			last.markerCommand === markerCommand &&
			last.automaticColor === automaticColor &&
			last.anchor.x === anchor.x &&
			last.anchor.y === anchor.y &&
			last.anchor.w === anchor.w &&
			last.anchor.h === anchor.h
		)
			return last
		this.lastBase = {
			id: o.id,
			textSize,
			kind,
			fill,
			iconFill,
			iconFillSlot,
			font,
			textColor,
			textColorSlot,
			textBox,
			marker,
			markerCommand,
			automaticColor,
			anchor,
		}
		return this.lastBase
	}

	private lastStar: StarSession | null = null

	/**
	 * The star toolbar (spec `investment-stars`, design D5): exactly one shape is selected, its
	 * definition is of the annotation family, no gesture runs (a drag, a brush, a resize) and no
	 * text is open. The same object while nothing in it moved.
	 */
	private starSession(delta: Delta): StarSession | null {
		const [o, ...others] = delta.selection
		const def = o && this.definitions.find((d) => d.key === o.kind)
		if (
			!o ||
			others.length > 0 ||
			def?.family !== 'annotation' ||
			def.numbered ||
			delta.dragging ||
			delta.resizing ||
			delta.editing
		) {
			this.lastStar = null
			return null
		}
		const anchor = screenAnchor(o, delta.camera)
		const last = this.lastStar
		if (
			last &&
			last.id === o.id &&
			last.kind === o.kind &&
			last.anchor.x === anchor.x &&
			last.anchor.y === anchor.y &&
			last.anchor.w === anchor.w &&
			last.anchor.h === anchor.h
		)
			return last
		this.lastStar = { id: o.id, kind: o.kind, anchor }
		return this.lastStar
	}

	private lastTeam: TeamSession | null = null

	/**
	 * The team toolbar (spec `teaming-options`, design D5): exactly one shape is selected, its
	 * definition is of the teaming family, no gesture runs (a drag, a brush, a resize) and no text
	 * is open. The same object while nothing in it moved.
	 */
	private teamSession(delta: Delta): TeamSession | null {
		const [o, ...others] = delta.selection
		const def = o && this.definitions.find((d) => d.key === o.kind)
		if (
			!o ||
			others.length > 0 ||
			def?.family !== 'teaming' ||
			delta.dragging ||
			delta.resizing ||
			delta.editing
		) {
			this.lastTeam = null
			return null
		}
		const anchor = screenAnchor(o, delta.camera)
		const last = this.lastTeam
		if (
			last &&
			last.id === o.id &&
			last.kind === o.kind &&
			last.anchor.x === anchor.x &&
			last.anchor.y === anchor.y &&
			last.anchor.w === anchor.w &&
			last.anchor.h === anchor.h
		)
			return last
		this.lastTeam = { id: o.id, kind: o.kind, anchor }
		return this.lastTeam
	}

	private lastBadge: BadgeSession | null = null

	/**
	 * The badge toolbar (spec `lifecycle-badges`, design D5): exactly one shape is selected, its
	 * definition is numbered, no gesture runs (a drag, a brush, a resize) and no text is open. The
	 * number is the one the scene holds for the shape. The same object while nothing in it moved.
	 */
	private badgeSession(delta: Delta): BadgeSession | null {
		const [o, ...others] = delta.selection
		const def = o && this.definitions.find((d) => d.key === o.kind)
		if (
			!o ||
			others.length > 0 ||
			def?.numbered !== true ||
			delta.dragging ||
			delta.resizing ||
			delta.editing
		) {
			this.lastBadge = null
			return null
		}
		const number = badgeNumber(this.scene.dataOf(o.id)?.number)
		const anchor = screenAnchor(o, delta.camera)
		const last = this.lastBadge
		if (
			last &&
			last.id === o.id &&
			last.number === number &&
			last.anchor.x === anchor.x &&
			last.anchor.y === anchor.y &&
			last.anchor.w === anchor.w &&
			last.anchor.h === anchor.h
		)
			return last
		this.lastBadge = { id: o.id, number, anchor }
		return this.lastBadge
	}

	private lastShape: ShapeSession | null = null

	/**
	 * The shape toolbar (spec `shape-toolbar`, design D8): exactly one shape is selected, its
	 * definition has a pictogram and is not of the Base family (which has its own toolbar), no
	 * gesture runs (a drag, a brush, a resize) and no text is open. The anchor is the box of the
	 * shape in screen pixels. The same object while nothing in it moved.
	 */
	private shapeSession(delta: Delta): ShapeSession | null {
		const [o, ...others] = delta.selection
		const def = o && this.definitions.find((d) => d.key === o.kind)
		if (
			!o ||
			others.length > 0 ||
			!def?.icon ||
			def.family === 'base' ||
			delta.dragging ||
			delta.resizing ||
			delta.editing
		) {
			this.lastShape = null
			return null
		}
		const c = delta.camera
		const kind = o.kind
		const data = this.scene.dataOf(o.id)
		const iconFill = data?.iconFill
		const iconFillSlot = data?.colorRefs?.iconFill ?? undefined
		const font = data?.font
		const textColor = data?.textColor
		const textColorSlot = data?.colorRefs?.textColor ?? undefined
		const textBox = data?.textBox !== undefined
		const locked = data?.locked === true
		const automaticColor = def?.text?.color ?? '#000000'
		const anchor = screenAnchor(o, c)
		const textSize = this.textSizeShown([o.id])
		const last = this.lastShape
		if (
			last &&
			last.id === o.id &&
			sameShownSize(last.textSize, textSize) &&
			last.kind === kind &&
			last.iconFill === iconFill &&
			last.iconFillSlot === iconFillSlot &&
			last.font === font &&
			last.textColor === textColor &&
			last.textColorSlot === textColorSlot &&
			last.textBox === textBox &&
			last.locked === locked &&
			last.automaticColor === automaticColor &&
			last.anchor.x === anchor.x &&
			last.anchor.y === anchor.y &&
			last.anchor.w === anchor.w &&
			last.anchor.h === anchor.h
		)
			return last
		this.lastShape = {
			id: o.id,
			textSize,
			kind,
			iconFill,
			iconFillSlot,
			font,
			textColor,
			textColorSlot,
			textBox,
			locked,
			automaticColor,
			anchor,
		}
		return this.lastShape
	}

	private lastText: TextSession | null = null

	/**
	 * The text toolbar of a Post-it or a free text (spec `post-it` and `free-text`): exactly one
	 * shape is selected, its kind is of the Note family (the Post-it and the free text, and nothing
	 * else), its definition carries text, no gesture runs and no text is open. The same object
	 * while nothing in it moved.
	 */
	private textSession(delta: Delta): TextSession | null {
		const [o, ...others] = delta.selection
		const def = o && this.definitions.find((d) => d.key === o.kind)
		if (
			!o ||
			others.length > 0 ||
			def?.family !== 'note' ||
			def?.text?.grow !== true ||
			delta.dragging ||
			delta.resizing ||
			delta.editing
		) {
			this.lastText = null
			return null
		}
		const c = delta.camera
		const data = this.scene.dataOf(o.id)
		const font = data?.font
		const textColor = data?.textColor
		const textColorSlot = data?.colorRefs?.textColor ?? undefined
		const automaticColor = def.text?.color ?? '#1f1f1f'
		// The fill of a Post-it is a choice of the shape over the colour of its kind; a free text
		// has no fill at all, so it shows no Color button (postit-colors, design D6).
		const fillable = def.style.fillSource !== 'kind'
		const fill = fillable ? data?.fill : undefined
		const defaultFill =
			def.style.fillSource === 'shapeOrKind' ? (def.style.fill ?? undefined) : undefined
		const anchor = screenAnchor(o, c)
		const textSize = this.textSizeShown([o.id])
		const last = this.lastText
		if (
			last &&
			last.id === o.id &&
			sameShownSize(last.textSize, textSize) &&
			last.font === font &&
			last.textColor === textColor &&
			last.textColorSlot === textColorSlot &&
			last.automaticColor === automaticColor &&
			last.fill === fill &&
			last.defaultFill === defaultFill &&
			last.fillable === fillable &&
			last.anchor.x === anchor.x &&
			last.anchor.y === anchor.y &&
			last.anchor.w === anchor.w &&
			last.anchor.h === anchor.h
		)
			return last
		this.lastText = {
			id: o.id,
			textSize,
			font,
			textColor,
			textColorSlot,
			automaticColor,
			fill,
			defaultFill,
			fillable,
			anchor,
		}
		return this.lastText
	}

	private lastComposition: CompositionSession | null = null

	/**
	 * The composition palette (selection-composition, design D8; `groups`, design D6): shown for
	 * two or more units, or for exactly one selected group, after a click, a Shift-click, a
	 * rectangle or a lasso, when no gesture runs (no drag, no resize, no brush) and no text is
	 * open. The anchor is the union of the selected outlines in screen pixels. The same object
	 * while nothing in it moved, so that the palette does not re-render on every frame.
	 */
	private compositionSession(delta: Delta): CompositionSession | null {
		const selection = delta.selection
		const { units, groups } = delta.composition
		if (
			(units < 2 && groups < 1) ||
			selection.length < 1 ||
			delta.dragging ||
			delta.resizing ||
			delta.editing
		) {
			this.lastComposition = null
			return null
		}
		const c = delta.camera
		let left = Number.POSITIVE_INFINITY
		let top = Number.POSITIVE_INFINITY
		let right = Number.NEGATIVE_INFINITY
		let bottom = Number.NEGATIVE_INFINITY
		for (const o of selection) {
			const b = boundsOf(o)
			left = Math.min(left, b.x)
			top = Math.min(top, b.y)
			right = Math.max(right, b.x + b.w)
			bottom = Math.max(bottom, b.y + b.h)
		}
		const anchor = {
			x: (left - c.x) * c.zoom,
			y: (top - c.y) * c.zoom,
			w: (right - left) * c.zoom,
			h: (bottom - top) * c.zoom,
		}
		const ids = selection.map((o) => o.id)
		const textSize =
			units >= 2 && this.textSizeItems(ids).length > 0 ? this.textSizeShown(ids) : null
		const last = this.lastComposition
		if (
			last &&
			(last.textSize === null
				? textSize === null
				: textSize !== null && sameShownSize(last.textSize, textSize)) &&
			last.anchor.x === anchor.x &&
			last.anchor.y === anchor.y &&
			last.anchor.w === anchor.w &&
			last.anchor.h === anchor.h &&
			last.units === units &&
			last.groups === groups
		)
			return last
		this.lastComposition = { anchor, units, groups, textSize }
		return this.lastComposition
	}

	private lastShapeStyle: ShapeStyleSession | null = null

	/**
	 * The shape style bar (spec `shapes`, shape-style design D8): one or more shapes are selected,
	 * every one of a kind whose definition has a `draw` part (never a key), no gesture runs and no
	 * text is open. The anchor is the union of the turned boxes in screen pixels. The same object
	 * while nothing in it changed.
	 */
	private shapeStyleSession(delta: Delta): ShapeStyleSession | null {
		const selection = delta.selection
		const free = selection.every((o) => this.definitions.find((d) => d.key === o.kind)?.draw)
		if (selection.length < 1 || !free || delta.dragging || delta.resizing || delta.editing) {
			this.lastShapeStyle = null
			return null
		}
		const c = delta.camera
		let left = Number.POSITIVE_INFINITY
		let top = Number.POSITIVE_INFINITY
		let right = Number.NEGATIVE_INFINITY
		let bottom = Number.NEGATIVE_INFINITY
		for (const o of selection) {
			const b = boundsOf(o)
			left = Math.min(left, b.x)
			top = Math.min(top, b.y)
			right = Math.max(right, b.x + b.w)
			bottom = Math.max(bottom, b.y + b.h)
		}
		const anchor = {
			x: (left - c.x) * c.zoom,
			y: (top - c.y) * c.zoom,
			w: (right - left) * c.zoom,
			h: (bottom - top) * c.zoom,
		}
		const shapes = selection.flatMap((o) => {
			const data = this.scene.dataOf(o.id)
			return data ? [data] : []
		})
		const values = shapeStyleValues(shapes, this.definitions)
		const ids = selection.map((o) => o.id)
		const textBox = shapes.length === 1 && shapes[0]?.textBox !== undefined
		const { units, groups } = delta.composition
		const composition = units >= 2 || groups >= 1
		const next: ShapeStyleSession = { ids, values, textBox, composition, anchor }
		const last = this.lastShapeStyle
		if (last && JSON.stringify(last) === JSON.stringify(next)) return last
		this.lastShapeStyle = next
		return next
	}

	private lastConnectorStyle: ConnectorStyleSession | null = null

	/**
	 * The connector style bar (spec `connectors`, connector-style design D7): one or more shapes are
	 * selected, every one of a kind whose primitive is a connector (never a key), no gesture runs (a
	 * drag, a rectangle or a lasso, the drawing of a connector, the drag of an end) and no text is
	 * open. The anchor is the union of the boxes of the routes in screen pixels. The same object
	 * while nothing in it changed.
	 */
	private connectorStyleSession(delta: Delta): ConnectorStyleSession | null {
		const selection = delta.selection
		const lines = selection.every(
			(o) => this.definitions.find((d) => d.key === o.kind)?.primitive.type === 'connector',
		)
		if (
			selection.length < 1 ||
			!lines ||
			delta.dragging ||
			delta.connecting ||
			delta.resizing ||
			delta.brush ||
			delta.editing
		) {
			this.lastConnectorStyle = null
			return null
		}
		const c = delta.camera
		let left = Number.POSITIVE_INFINITY
		let top = Number.POSITIVE_INFINITY
		let right = Number.NEGATIVE_INFINITY
		let bottom = Number.NEGATIVE_INFINITY
		for (const o of selection) {
			const b = boundsOf(o)
			left = Math.min(left, b.x)
			top = Math.min(top, b.y)
			right = Math.max(right, b.x + b.w)
			bottom = Math.max(bottom, b.y + b.h)
		}
		const anchor = {
			x: (left - c.x) * c.zoom,
			y: (top - c.y) * c.zoom,
			w: (right - left) * c.zoom,
			h: (bottom - top) * c.zoom,
		}
		const shapes = selection.flatMap((o) => {
			const data = this.scene.dataOf(o.id)
			return data ? [data] : []
		})
		const values = connectorStyleValues(shapes, this.definitions)
		const ids = selection.map((o) => o.id)
		const { units, groups } = delta.composition
		const composition = units >= 2 || groups >= 1
		const next: ConnectorStyleSession = { ids, values, composition, anchor }
		const last = this.lastConnectorStyle
		if (last && JSON.stringify(last) === JSON.stringify(next)) return last
		this.lastConnectorStyle = next
		return next
	}

	private lastLockBar: LockBarSession | null = null

	/**
	 * The lock bar (change `lock-button-placement`, design D2 and D3): a selection, no gesture runs
	 * and no text is open. The anchor is the union of the boxes of the selection in screen pixels.
	 * The same object while nothing in it changed.
	 */
	private lockBarSession(delta: Delta): LockBarSession | null {
		const selection = delta.selection
		if (
			selection.length < 1 ||
			delta.dragging ||
			delta.connecting ||
			delta.resizing ||
			delta.brush ||
			delta.editing
		) {
			this.lastLockBar = null
			return null
		}
		const c = delta.camera
		let left = Number.POSITIVE_INFINITY
		let top = Number.POSITIVE_INFINITY
		let right = Number.NEGATIVE_INFINITY
		let bottom = Number.NEGATIVE_INFINITY
		for (const o of selection) {
			const b = boundsOf(o)
			left = Math.min(left, b.x)
			top = Math.min(top, b.y)
			right = Math.max(right, b.x + b.w)
			bottom = Math.max(bottom, b.y + b.h)
		}
		const anchor = {
			x: (left - c.x) * c.zoom,
			y: (top - c.y) * c.zoom,
			w: (right - left) * c.zoom,
			h: (bottom - top) * c.zoom,
		}
		const { units, groups } = delta.composition
		const next: LockBarSession = {
			locked: delta.lockState === 'locked',
			single: selection.length === 1,
			composition: units >= 2 || groups >= 1,
			anchor,
		}
		const last = this.lastLockBar
		if (last && JSON.stringify(last) === JSON.stringify(next)) return last
		this.lastLockBar = next
		return next
	}

	private lastColors: readonly DocumentColor[] = []

	/** The document colours, the same array while they do not change (change `document-colors`). */
	private readDocumentColors(): readonly DocumentColor[] {
		const colors = this.documentColors()
		if (JSON.stringify(colors) !== JSON.stringify(this.lastColors)) this.lastColors = colors
		return this.lastColors
	}

	/**
	 * The same value as the last one published while its content did not change, so that a delta
	 * that changes only the camera renders no page (change `online-pan-fluidity`, design D4).
	 */
	private readonly published = new Map<string, unknown>()
	private stable<T>(key: string, value: T): T {
		const last = this.published.get(key) as T | undefined
		if (last !== undefined && JSON.stringify(last) === JSON.stringify(value)) return last
		this.published.set(key, value)
		return value
	}

	private publish(): void {
		const delta = this.lastDelta
		if (!delta) return
		const state: UiState = {
			avatar: this.avatarSession(delta),
			base: this.baseSession(delta),
			star: this.starSession(delta),
			badge: this.badgeSession(delta),
			team: this.teamSession(delta),
			shape: this.shapeSession(delta),
			text: this.textSession(delta),
			composition: this.compositionSession(delta),
			shapeStyle: this.shapeStyleSession(delta),
			connectorStyle: this.connectorStyleSession(delta),
			pathHandles: delta.pathHandles !== undefined,
			editing: this.session(delta),
			lockState: delta.lockState,
			lockBar: this.lockBarSession(delta),
			frameName: this.frameNameSession(delta),
			frame: this.frameSession(delta),
			nonOverlap: delta.nonOverlap,
			memberNonOverlap: delta.memberNonOverlap,
			scaleMembers: delta.scaleMembers,
			shadows: delta.shadows,
			grid: delta.grid,
			snap: delta.snap,
			guides: delta.guidesEnabled,
			language: this.language,
			modified: this.modified,
			tool: delta.tool ?? null,
			tools: this.stable('tools', delta.tools),
			zoom: delta.camera.zoom,
			alert: this.alert,
			alertName: this.alert === 'exportFailed' ? this.failedExport : null,
			exportable: delta.exportable,
			blockedWindow: this.blocked ? ('document' in this.blocked ? 'document' : 'blank') : null,
			imageRefusals: this.refusals,
			history: this.stable('history', this.board.history()),
			textSelected: this.textSelected(delta),
			pages: this.stable('pages', delta.pages),
			currentPage: delta.page,
			slides: this.slides,
			transition: delta.transition === 'cut' ? 'cut' : 'animated',
			documentColors: this.readDocumentColors(),
		}
		for (const l of this.listeners) l(state)
	}

	// ---------------------------------------------------------------- the command language

	/**
	 * Applies a command of the command language to the open board (change `agent-commands`, design
	 * D11 and D14): a JSON text or an object, sent as one recorded input. A text that is not a
	 * command is answered `invalidCommand` and records nothing.
	 */
	async applyCommand(json: string | object): Promise<CommandOutcome> {
		let command: Command
		try {
			command = (typeof json === 'string' ? JSON.parse(json) : structuredClone(json)) as Command
		} catch (e) {
			return invalidCommand(e)
		}
		// The official cards are resolved first (design D12): the page loads their pictures into
		// the session and writes them in the command, so that the core and the log see a picture.
		const fresh: string[] = []
		const refused = await this.resolveCards(command, fresh)
		const discard = () => {
			for (const id of fresh) this.board.discard_asset(id)
		}
		if (refused) {
			discard()
			return refused
		}
		// The bytes of the images are taken in next (change `agent-commands-board`, design D9): the
		// pipeline of `image-import` adds their assets, and the command carries their pictures, never
		// their bytes, into the core and the log.
		let prepared: ReturnType<Board['prepare_command']>
		try {
			prepared = this.board.prepare_command(command)
		} catch (e) {
			discard()
			return invalidCommand(e)
		}
		if (prepared.outcome || !prepared.command) {
			discard()
			return prepared.outcome ?? invalidCommand('the images of the command were not taken in')
		}
		command = prepared.command
		fresh.push(...prepared.fresh)
		const input: Input = { type: 'command', command, t: performance.now() }
		this.commandOutcome = undefined
		try {
			this.send(input)
		} catch (e) {
			// The binding refused the input before the core saw it: it leaves the log.
			if (this.log[this.log.length - 1] === input) this.log.pop()
			discard()
			return invalidCommand(e)
		}
		const outcome = this.commandOutcome ?? invalidCommand('the core gave no outcome')
		if (!outcome.ok) discard()
		return outcome
	}

	/**
	 * Writes the `picture` of every element of the kind `card` that names an official card, from
	 * the bundled file in the language the rule gives (design D12), and keeps the assets it took in
	 * in `fresh`. Answers the failure of an unknown card or a file that cannot be read.
	 */
	private async resolveCards(command: Command, fresh: string[]): Promise<CommandOutcome | null> {
		if (command.op !== 'create') return null
		type Element = {
			kind: string
			card?: { deck: string; file: string }
			language?: string
			picture?: { asset: string; w: number; h: number }
			children?: Element[]
		}
		const walk = async (element: Element, pointer: string): Promise<CommandOutcome | null> => {
			if (element.kind === 'card' && element.card) {
				const found = findCard(element.card.deck, element.card.file)
				if ('error' in found) {
					return failedCommand({ ...found.error, pointer: `${pointer}${found.error.pointer}` })
				}
				const { cardUrl } = await import('../cards/urls')
				const language = cardLanguage(found.card, element.language, this.board.language())
				const address = cardUrl(element.card.deck, found.card, language)
				let bytes: Uint8Array | null = null
				try {
					const answer = address === undefined ? null : await fetch(address)
					if (answer?.ok) bytes = new Uint8Array(await answer.arrayBuffer())
				} catch {
					bytes = null
				}
				const taken = bytes ? this.addImageAsset(bytes) : null
				if (!taken || 'error' in taken) {
					return failedCommand({
						code: 'missingPicture',
						message: `The picture of the card ${element.card.deck}/${element.card.file} could not be read.`,
						pointer: `${pointer}/card`,
					})
				}
				if (taken.fresh) fresh.push(taken.assetId)
				element.picture = { asset: taken.assetId, w: taken.width, h: taken.height }
			}
			for (const [i, child] of (element.children ?? []).entries()) {
				const refused = await walk(child, `${pointer}/children/${i}`)
				if (refused) return refused
			}
			return null
		}
		return walk(command as unknown as Element, '')
	}

	/** The document as a tree an agent reads, with the warnings (design D10). */
	describe(): Description {
		return this.board.describe()
	}

	/** The document as a short indented text (design D10). */
	describeText(): string {
		return this.board.describe_text()
	}

	/** The vocabulary of the command language (design D13). */
	kinds(): KindInfo[] {
		return kinds().kinds
	}

	/** The JSON Schema of the commands (design D9). */
	commandSchema(): string {
		return command_schema()
	}

	// ---------------------------------------------------------------- recorder and measures

	eventLog(): Input[] {
		return structuredClone(this.log)
	}

	clearLog(): void {
		this.log.length = 0
		this.patchLog.length = 0
	}

	/** The patches of the deltas since the last seed or `clearLog`, in order (design D8). */
	patches(): Patch[] {
		return structuredClone(this.patchLog)
	}

	/** Applies a remote patch numbered `seq` as a recorded input (design D6, D8). */
	applyPatch(patch: Patch, seq: number): void {
		this.send({ type: 'remotePatch', patch, seq, t: performance.now() })
	}

	replay(log: Input[]): void {
		for (const input of log) this.send(input, false)
	}

	startPerf(): void {
		this.perfOn = true
		this.perfMoves = []
		this.perfHandles = []
		this.perfDraws = []
		this.perfFrames = []
		this.lastFrame = performance.now()
		const tick = (now: number) => {
			this.perfFrames.push(now - this.lastFrame)
			this.lastFrame = now
			this.frameHandle = requestAnimationFrame(tick)
		}
		this.frameHandle = requestAnimationFrame(tick)
	}

	stopPerf(): PerfStats {
		this.perfOn = false
		cancelAnimationFrame(this.frameHandle)
		return {
			moves: this.perfMoves,
			handles: this.perfHandles,
			draws: this.perfDraws,
			frames: this.perfFrames.slice(1),
		}
	}

	// ---------------------------------------------------------------- DOM input

	/** Screen position relative to the board. */
	private local(e: { clientX: number; clientY: number }): { x: number; y: number } {
		const r = this.root.getBoundingClientRect()
		return { x: e.clientX - r.left, y: e.clientY - r.top }
	}

	/** Client position of a point given relative to the board (for the test hook). */
	toClient(p: { x: number; y: number }): { x: number; y: number } {
		const r = this.root.getBoundingClientRect()
		return { x: p.x + r.left, y: p.y + r.top }
	}

	/**
	 * A press with the accelerator key on a link opens its address outside the page, through the
	 * host. The address was checked by the core when the text was read or written; the host is not
	 * trusted to check it, so it is checked again here.
	 */
	private openLinkAt(e: PointerEvent): void {
		if (!(IS_MAC ? e.metaKey : e.ctrlKey)) return
		const link = e.target instanceof Element ? e.target.closest('.rich-text a[href]') : null
		const href = link?.getAttribute('href')
		if (href && link_address(href) === href) this.host.openExternal(href)
	}

	/**
	 * The wheel and the zoom gesture move the camera, over the board and over an open shape, by the
	 * rule of the navigation mode (change `mouse-wheel-zoom`, design D1).
	 */
	private forwardWheel(e: WheelEvent): void {
		e.preventDefault()
		const input = wheelInput(this.navigation, {
			...this.local(e),
			deltaX: e.deltaX,
			deltaY: e.deltaY,
			deltaMode: e.deltaMode,
			mods: modsOf(e),
			t: e.timeStamp,
		})
		if (input) this.send(input)
	}

	/**
	 * A finger on the board (change `mobile-touch`, design D3): the tracker decides, and the
	 * gateway forwards the press as a mouse press, moves the camera through recorded `setCamera`
	 * inputs, or turns a tap on the background into a click.
	 */
	private touchInput(
		e: PointerEvent,
		phase: 'down' | 'move' | 'up' | 'cancel',
		forward: (e: PointerEvent) => void,
	): void {
		const at = this.local(e)
		const action =
			phase === 'down'
				? this.touch.down(e.pointerId, at.x, at.y)
				: phase === 'move'
					? this.touch.move(e.pointerId, at.x, at.y)
					: phase === 'up'
						? this.touch.up(e.pointerId, at.x, at.y)
						: this.touch.cancel(e.pointerId)
		switch (action.type) {
			case 'forward':
				forward(e)
				break
			case 'pan': {
				const c = this.board.camera()
				this.placeCamera({ x: c.x - action.dx / c.zoom, y: c.y - action.dy / c.zoom, zoom: c.zoom })
				break
			}
			case 'pinch':
				this.placeCamera(action.camera)
				break
			case 'cancelPress':
				this.send({ type: 'cancelPress', t: e.timeStamp })
				break
			case 'click':
				this.send({ type: 'pointerDown', ...at, button: 0, mods: modsOf(e), t: e.timeStamp })
				this.send({ type: 'pointerUp', ...at, button: 0, mods: modsOf(e), t: e.timeStamp })
				break
			default:
				break
		}
	}

	/**
	 * The step of the next edge scroll frame (design D2, D3, D4), or null when the board must not
	 * scroll: no mouse or pen button down, a gesture that does not scroll, a presentation, or the
	 * pointer away from the band.
	 */
	private edgeStep(): { dx: number; dy: number } | null {
		if (!this.pressed || this.pressType === 'touch' || this.presenting) return null
		if (!this.lastDelta?.edgeScroll || !this.edgeAt) return null
		const r = this.root.getBoundingClientRect()
		const step = edgeScrollStep(this.edgeAt, { width: r.width, height: r.height })
		return step.dx === 0 && step.dy === 0 ? null : step
	}

	/** Starts the frames of the edge scroll after a pointer event, when the board must scroll. */
	private edgeScroll(e: PointerEvent): void {
		this.edgeAt = this.local(e)
		this.edgeMods = modsOf(e)
		if (this.edgeFrame === 0 && this.edgeStep())
			this.edgeFrame = requestAnimationFrame(this.edgeTick)
	}

	/**
	 * One frame of the edge scroll: one recorded `setCamera` that moves the camera by the step at
	 * the same zoom, then one recorded `pointerMove` at the same screen point, so that the gesture
	 * follows the document under the pointer. It stops at the first frame where the board must not
	 * scroll.
	 */
	private readonly edgeTick = (): void => {
		this.edgeFrame = 0
		const step = this.edgeStep()
		if (!step || !this.edgeAt) return
		const c = this.board.camera()
		this.placeCamera({ x: c.x + step.dx / c.zoom, y: c.y + step.dy / c.zoom, zoom: c.zoom })
		this.send({ type: 'pointerMove', ...this.edgeAt, mods: this.edgeMods, t: performance.now() })
		this.edgeFrame = requestAnimationFrame(this.edgeTick)
	}

	/** Cancels the pending frame of the edge scroll at once (a release, a canceled pointer). */
	private stopEdgeScroll(): void {
		if (this.edgeFrame !== 0) cancelAnimationFrame(this.edgeFrame)
		this.edgeFrame = 0
	}

	/** Puts the top left corner of the board at a document point, as one recorded `setCamera` input. */
	private placeCamera({ x, y, zoom }: { x: number; y: number; zoom: number }): void {
		const r = this.root.getBoundingClientRect()
		this.send({
			type: 'setCamera',
			centerX: x + r.width / (2 * zoom),
			centerY: y + r.height / (2 * zoom),
			zoom,
			width: r.width,
			height: r.height,
			t: performance.now(),
		})
	}

	/**
	 * True when Space may turn the Hand on: the focus is on the board, not in a text, a field, a
	 * dialog, a menu, a control reached with the keyboard, an open shape or under a modal dialog
	 * (design D4). A button that only holds the focus of a mouse click gives Space to the board.
	 */
	private handEligible(target: Element | null): boolean {
		if (modalDialogOpen() || this.editing() !== null) return false
		if (!pageKeyOwner(target)) return false
		if (!target) return true
		if (target.closest('[role="dialog"], [role="menu"]')) return false
		const control = target.closest('button, [role="menuitemradio"]')
		if (control) return control === this.pointerFocus
		return !target.closest('[data-text-ui]')
	}

	/** The Hand is armed or pans: the laser leaves the presses to it (design D4). */
	handActive(): boolean {
		return this.hand.mode !== 'off'
	}

	/** Space with the focus on `target` turns the Hand on: the laser leaves the key to it. */
	handTakesSpace(target: EventTarget | null): boolean {
		return this.handEligible(target instanceof Element ? target : null)
	}

	/** Tells the page when the Hand tool turns on or off (change `hand-tool`, design D3). */
	private handToolListener: ((on: boolean) => void) | null = null

	setHandToolListener(listener: ((on: boolean) => void) | null): void {
		this.handToolListener = listener
	}

	/** The permanent Hand tool is on. */
	handToolOn(): boolean {
		return this.hand.tool
	}

	/**
	 * Turns the permanent Hand tool on or off (change `hand-tool`, design D3): the same machine as
	 * the temporary Hand, so its presses, its pan and its cursors are the temporary Hand's. Local
	 * state of the page: no input of the core, no patch, no undo step.
	 */
	setHandTool(on: boolean): void {
		if (on === this.hand.tool) return
		// Turning the Hand on disarms an armed creation tool.
		if (on && this.lastDelta?.tool) this.setTool(null)
		this.setHand(on ? toolOn(this.hand) : toolOff(this.hand))
		this.handToolListener?.(on)
	}

	/** Moves the Hand to a new state and shows its cursor over the board. */
	private setHand(hand: Hand): void {
		this.hand = hand
		const cursor = handCursor(hand)
		this.root.classList.toggle('hand-open', cursor === 'grab')
		this.root.classList.toggle('hand-closed', cursor === 'grabbing')
		if (hand.mode !== 'panning') this.panAt = null
	}

	attach(): () => void {
		const root = this.root
		// The Hand takes its presses before the board (capture phase): a press it takes reaches no
		// pointer input, no link and no click of the board (design D4).
		const handDown = (e: PointerEvent) => {
			if (e.pointerType === 'touch') return
			this.middleHeld = e.button === 1
			// The primary button pans while Space holds the Hand; the middle one pans in any mode.
			if (e.button !== 0 && e.button !== 1) {
				if (this.hand.mode !== 'off') {
					e.preventDefault()
					e.stopImmediatePropagation()
				}
				return
			}
			const { hand, taken } = handPress(this.hand, e.button, { gestureRunning: this.pressed })
			if (!taken) return
			e.preventDefault()
			e.stopImmediatePropagation()
			const starts = hand.mode === 'panning' && this.hand.mode !== 'panning'
			this.setHand(hand)
			if (starts) {
				root.setPointerCapture(e.pointerId)
				this.panAt = this.local(e)
			}
		}
		// A pan moves the camera so that the board point under the pointer stays under it.
		const handMove = (e: PointerEvent) => {
			if (this.hand.mode !== 'panning' || !this.panAt || e.pointerType === 'touch') return
			e.stopImmediatePropagation()
			const at = this.local(e)
			const c = this.board.camera()
			this.placeCamera({
				x: c.x - (at.x - this.panAt.x) / c.zoom,
				y: c.y - (at.y - this.panAt.y) / c.zoom,
				zoom: c.zoom,
			})
			this.panAt = at
		}
		// The paste of the primary selection comes in the same task as the release: the flag stays
		// on until that task is over.
		const middleUp = (e: PointerEvent) => {
			if (e.button === 1 && this.middleHeld)
				setTimeout(() => {
					this.middleHeld = false
				}, 0)
		}
		// Taken before any other listener, the open text's included (capture phase on the window).
		const middlePaste = (e: ClipboardEvent) => {
			if (!this.middleHeld) return
			e.preventDefault()
			e.stopImmediatePropagation()
		}
		const handUp = (e: PointerEvent) => {
			if (this.hand.mode !== 'panning' || e.pointerType === 'touch') return
			e.stopImmediatePropagation()
			this.setHand(handRelease(this.hand, e.button))
			if (this.hand.mode !== 'panning' && root.hasPointerCapture(e.pointerId))
				root.releasePointerCapture(e.pointerId)
		}
		const touchDown = (e: PointerEvent) => {
			e.preventDefault()
			this.touchInput(e, 'down', mouseDown)
		}
		const down = (e: PointerEvent) => {
			if (e.pointerType === 'touch') return touchDown(e)
			mouseDown(e)
		}
		const mouseDown = (e: PointerEvent) => {
			if (e.button !== 0) return
			this.openLinkAt(e)
			e.preventDefault()
			// The press does not move the focus (it is prevented above): a button that had it
			// gives it back, so that Enter and Space go to the board again and not to the button. So
			// does a row of the Presentation panel, so that Escape keeps its role on the board.
			const active = document.activeElement
			if (
				active instanceof HTMLElement &&
				active.closest('button, [role="menuitemradio"], .presentation-panel')
			)
				active.blur()
			this.pressed = true
			this.pressType = e.pointerType
			root.setPointerCapture(e.pointerId)
			this.send({
				type: 'pointerDown',
				...this.local(e),
				button: e.button,
				mods: modsOf(e),
				t: e.timeStamp,
			})
			this.edgeScroll(e)
		}
		const move = (e: PointerEvent) => {
			if (e.pointerType === 'touch') return this.touchInput(e, 'move', mouseMove)
			mouseMove(e)
		}
		const mouseMove = (e: PointerEvent) => {
			this.pointer = this.local(e)
			if (!this.pressed) return
			const start = this.perfOn ? performance.now() : 0
			this.send({ type: 'pointerMove', ...this.local(e), mods: modsOf(e), t: e.timeStamp })
			if (this.perfOn) this.perfMoves.push(performance.now() - start)
			this.edgeScroll(e)
		}
		const up = (e: PointerEvent) => {
			if (e.pointerType === 'touch') return this.touchInput(e, 'up', mouseUp)
			mouseUp(e)
		}
		const mouseUp = (e: PointerEvent) => {
			if (e.button !== 0 || !this.pressed) return
			this.pressed = false
			this.stopEdgeScroll()
			if (root.hasPointerCapture(e.pointerId)) root.releasePointerCapture(e.pointerId)
			this.send({
				type: 'pointerUp',
				...this.local(e),
				button: e.button,
				mods: modsOf(e),
				t: e.timeStamp,
			})
		}
		// A browser that cancels the pointer (a system gesture) must never leave a gesture open: the
		// cancel is a release at the last point.
		const cancel = (e: PointerEvent) => {
			if (e.pointerType === 'touch') return this.touchInput(e, 'cancel', mouseCancel)
			mouseCancel(e)
		}
		const mouseCancel = (e: PointerEvent) => {
			if (!this.pressed) return
			this.pressed = false
			this.stopEdgeScroll()
			if (root.hasPointerCapture(e.pointerId)) root.releasePointerCapture(e.pointerId)
			this.send({
				type: 'pointerUp',
				...this.local(e),
				button: 0,
				mods: modsOf(e),
				t: e.timeStamp,
			})
		}
		// A right click opens the context menu of the page (change `stacking-order`, design D8);
		// the browser's own menu never opens over the board. On macOS a click with Control is a
		// right click, but a Control press is the lasso: it opens no menu.
		const menu = (e: MouseEvent) => {
			e.preventDefault()
			if (this.hand.mode !== 'off') return
			if (IS_MAC && e.ctrlKey) return
			if (this.contextMenu?.isOpen() || modalDialogOpen() || this.pressed) return
			const at = this.local(e)
			const delta = this.send({ type: 'contextPress', ...at, t: e.timeStamp })
			if (delta.contextMenu) {
				this.menuAt = at
				this.contextMenu?.open({ x: e.clientX, y: e.clientY }, delta.contextMenu)
			}
		}
		const wheel = (e: WheelEvent) => this.forwardWheel(e)
		// A press outside the text ends the edit session first, then acts as it would have.
		const outside = (e: PointerEvent) => {
			if (this.editing() === null) return
			// A middle press over the board pans and leaves the text open (design D4), and so does a
			// primary mouse or pen press the Hand tool takes (change `hand-tool`, design D3).
			const handTakes =
				e.button === 1 || (e.button === 0 && this.hand.tool && e.pointerType !== 'touch')
			if (handTakes && e.target instanceof Node && root.contains(e.target)) return
			if (e.target instanceof Element && e.target.closest('[data-text-ui]')) return
			this.endEdit()
		}
		// Copy, cut and paste are the events the shortcuts raise: the clipboard is the system one, with
		// a text that carries a mark (clipboard, design D4). While a text is open they are the text's.
		const clipboardEvent = (e: ClipboardEvent): boolean =>
			boardOwnsClipboardEvent(e.target instanceof Element ? e.target : null, {
				editing: this.editing() !== null,
				gesture: this.pressed,
			})
		const copy = (e: ClipboardEvent) => {
			if (modalDialogOpen() || !clipboardEvent(e)) return
			e.preventDefault()
			const text = this.copyText()
			if (text !== undefined) e.clipboardData?.setData('text/plain', text)
		}
		const cut = (e: ClipboardEvent) => {
			if (modalDialogOpen() || !clipboardEvent(e)) return
			e.preventDefault()
			// A cut carries what a copy carries, then deletes it (nested-copy-resize, design D1).
			const text = this.copyText()
			if (text === undefined) return
			e.clipboardData?.setData('text/plain', text)
			this.deleteSelection()
		}
		const paste = (e: ClipboardEvent) => {
			if (modalDialogOpen() || !clipboardEvent(e)) return
			e.preventDefault()
			const data = e.clipboardData
			// The files of the clipboard: `files` where the browser fills it, else the file items.
			const files: File[] = Array.from(data?.files ?? [])
			if (files.length === 0)
				for (const item of Array.from(data?.items ?? []))
					if (item.kind === 'file') {
						const file = item.getAsFile()
						if (file) files.push(file)
					}
			const plan = planPaste<File & PasteFile>(
				{
					text: data?.getData('text/plain') ?? '',
					html: data?.getData('text/html') ?? '',
					files,
				},
				is_marked_copy,
			)
			this.pastePlan(plan)
		}
		const keydown = (e: KeyboardEvent) => {
			// A modal dialog of the page owns the keyboard while it is open: the board is silent
			// (change `help-dialog`, design D3). The element on screen is the element that silences
			// it, so no state has to be passed down or kept in sync.
			if (modalDialogOpen()) return
			const mods = modsOf(e)
			const k = e.key.toLowerCase()
			// New, Open, Save and Save As are the commands of the toolbar buttons, from the
			// keyboard: the browser must not show its own dialog or open a window of its own. They
			// work wherever the focus is, in an open text too (Save ends the edit first). The table
			// of `key-bindings.ts` is what this handler executes, so it cannot drift from the
			// shortcuts the Help dialog documents (change `help-dialog`, design D4).
			const command = commandFor(
				{
					key: k,
					code: e.code,
					accel: mods.accel,
					shift: e.shiftKey,
					alt: e.altKey,
					ctrl: e.ctrlKey,
				},
				PLATFORM,
			)
			// Export is the command of its button, from the keyboard. Cmd/Ctrl+Shift+X is no shortcut of
			// the text editor, so it works in an open text too (the gateway ends the edit first, as Save
			// does). The browser never acts on the key (design D8).
			if (command === 'export') {
				e.preventDefault()
				if (!e.repeat) this.exportOpener?.()
				return
			}
			// The presentation shortcut (change `presentation-mode`, design D2): on the board, the page
			// and its buttons, never in an open text or a text field, which keep the key. It is matched
			// before the core, which would open the selected shape on Enter.
			if (command === 'present') {
				if (this.editing() !== null) return
				if (!pageKeyOwner(e.target instanceof Element ? e.target : null)) return
				e.preventDefault()
				if (!e.repeat) this.presentOpener?.('first')
				return
			}
			if (command !== null && FILE_COMMANDS.has(command)) {
				e.preventDefault()
				if (!e.repeat) {
					if (command === 'save' || command === 'saveAs') {
						if (!this.saveRefused) void this.save(command === 'saveAs' ? 'saveAs' : 'save')
					} else if (this.hiddenCommands.has(`${command}-button`)) {
						// A command the toolbar leaves out does nothing from the keyboard either.
					} else if (command === 'open') void this.open()
					else void this.newDocument()
				}
				return
			}
			// The keys of the number field of the badge toolbar are the field's: Delete and Backspace
			// edit the number, the arrows move the caret, and the board does not see them.
			if (e.target instanceof Element && e.target.closest('[data-badge-field]')) return
			// Space on the board turns the temporary Hand on (change `mouse-wheel-zoom`, design D4):
			// the page never scrolls and the core never sees the key. Elsewhere Space keeps its role.
			if (k === ' ') {
				const target = e.target instanceof Element ? e.target : null
				const eligible = this.handEligible(target)
				this.setHand(
					spaceDown(this.hand, { repeat: e.repeat, eligible, gestureRunning: this.pressed }),
				)
				if (eligible) {
					e.preventDefault()
					const control = target?.closest('button, [role="menuitemradio"]')
					if (control instanceof HTMLElement) control.blur()
					return
				}
			}
			// Enter and Space on a button or a menu entry press it: the board does not take them.
			if (
				(k === 'enter' || k === ' ') &&
				e.target instanceof Element &&
				e.target.closest('button, [role="menuitemradio"]')
			)
				return
			// While a shape is open the keys belong to its text: only Escape reaches the board.
			if (this.editing() !== null) {
				// Escape in the link field closes the field and nothing else.
				const inField = e.target instanceof Element && e.target.closest('[data-text-field]')
				if (k === 'escape' && !inField) {
					e.preventDefault()
					this.endEdit()
				}
				return
			}
			// H turns the Hand tool on, V goes back to the selection tool (change `hand-tool`, design
			// D2), on the board and the buttons of the page; a text field and a menu keep the letters.
			// The core never sees them.
			if (command === 'handTool' || command === 'selectTool') {
				const target = e.target instanceof Element ? e.target : null
				if (target?.closest('[role="menu"]') || !pageKeyOwner(target)) return
				e.preventDefault()
				if (!e.repeat) this.setHandTool(command === 'handTool')
				return
			}
			// The zoom keys (change `zoom-shortcuts-fit`, design D2 and D3): on the board and the buttons
			// of the page, with the default prevented so that the browser does not zoom the page; a
			// text field, an editable element and a dialog keep them, and the core never sees them. A
			// held key repeats the steps, the reset does not.
			if (command === 'zoomIn' || command === 'zoomOut' || command === 'zoomReset') {
				if (!pageKeyOwner(e.target instanceof Element ? e.target : null)) return
				e.preventDefault()
				if (command === 'zoomReset') {
					if (!e.repeat) this.zoomTo(1)
				} else this.zoomStep(command === 'zoomIn' ? 1 : -1)
				return
			}
			// The fit keys (design D2 and D4): the same rule as the zoom keys, no repeat.
			if (command === 'fitContent' || command === 'fitSelection') {
				if (!pageKeyOwner(e.target instanceof Element ? e.target : null)) return
				e.preventDefault()
				if (!e.repeat) {
					if (command === 'fitContent') this.fitContent()
					else this.fitSelection()
				}
				return
			}
			// Escape with the Hand tool on leaves it and keeps the selection (design D2): the meanings
			// Escape had before (a dialog, a menu, an open text, the laser, the presentation) come first.
			if (
				k === 'escape' &&
				this.hand.tool &&
				!this.contextMenu?.isOpen() &&
				pageKeyOwner(e.target instanceof Element ? e.target : null)
			) {
				e.preventDefault()
				this.setHandTool(false)
				return
			}
			// Page Up and Page Down change the page (change `pages-ui`, design D6), with no modifier,
			// on the board and the buttons of the page; a text field and the page list keep them.
			if (command === 'previousPage' || command === 'nextPage') {
				if (!pageKeyOwner(e.target instanceof Element ? e.target : null)) return
				e.preventDefault()
				this.stepPage(command === 'previousPage' ? 'previous' : 'next')
				return
			}
			// The keys of the free stack (change `stacking-order`, design D7): on the board and the
			// buttons of the page; a text field and the page list keep them, as they keep Page Up.
			// Shift+F10 and the Menu key open the context menu over the selection (design D8).
			if (command === 'contextMenu') {
				if (!pageKeyOwner(e.target instanceof Element ? e.target : null)) return
				e.preventDefault()
				if (!this.contextMenu?.isOpen()) this.openContextMenuOverSelection()
				return
			}
			// The lock shortcut (change `shape-lock`, design D3): on the board and the buttons of the
			// page, as the keys of the free stack.
			if (command === 'lock') {
				if (!pageKeyOwner(e.target instanceof Element ? e.target : null)) return
				e.preventDefault()
				if (!e.repeat) this.setLocked()
				return
			}
			const stack = command === null ? undefined : STACK_KEYS[command]
			if (stack !== undefined) {
				if (!pageKeyOwner(e.target instanceof Element ? e.target : null)) return
				e.preventDefault()
				this.arrange(stack)
				return
			}
			// Select all and the arrows: the board takes them on the board and leaves every control
			// of the page its own keys (`board-interaction`, design D3). An arrow in a menu moves
			// between its entries, in a text field it moves the caret.
			const accel = mods.accel === true
			if (isBoardKey(k, accel)) {
				const target = e.target instanceof Element ? e.target : null
				if (!boardOwnsKeyEvent(target, k, accel)) return
				e.preventDefault()
			}
			// Select all is decided with the controls of the page (`isBoardKey` above); every other
			// command of the table blocks the browser's own accelerator.
			if (command !== null && command !== 'selectAll') e.preventDefault()
			// Safari goes back in the page history on Backspace, which would drop the board.
			if (k === 'backspace' || k === 'delete') e.preventDefault()
			this.send({ type: 'keyDown', key: e.key, mods, t: e.timeStamp })
			// Enter opened a shape: the key must not reach the text that now has the focus.
			if (k === 'enter' && this.editing() !== null) e.preventDefault()
		}
		// A middle press over the board is the Hand's: no autoscroll, no paste of the primary
		// selection of Linux (design D4). Over a control, outside the board, it is left alone.
		const middleDefault = (e: MouseEvent) => {
			if (e.button === 1) e.preventDefault()
		}
		// A lost focus or a canceled pointer never leaves the Hand on: the pan ends where it is. A
		// lost focus or a hidden page also stops the edge scroll.
		const handOff = () => {
			this.stopEdgeScroll()
			if (this.hand !== HAND_OFF) this.setHand(handBlur(this.hand))
		}
		const hidden = () => {
			if (document.visibilityState === 'hidden') handOff()
		}
		const handCanceled = (e: PointerEvent) => {
			if (this.hand.mode !== 'panning' || e.pointerType === 'touch') return
			e.stopImmediatePropagation()
			this.setHand(handCancel(this.hand))
			if (root.hasPointerCapture(e.pointerId)) root.releasePointerCapture(e.pointerId)
		}
		const focusin = (e: FocusEvent) => {
			const target = e.target instanceof Element ? e.target : null
			this.pointerFocus = target && !target.matches(':focus-visible') ? target : null
		}
		const keyup = (e: KeyboardEvent) => {
			if (e.key === ' ') this.setHand(spaceUp(this.hand))
			if (this.editing() !== null) return
			if (e.target instanceof Element && e.target.closest('[data-badge-field]')) return
			this.send({ type: 'keyUp', key: e.key, mods: modsOf(e), t: e.timeStamp })
		}
		// Files dropped on the board are imported as the button does; the window never navigates to
		// a dropped file, wherever it lands. A drop that carries no file is left alone (a text may
		// be dropped in the text editor).
		const carriesFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files')
		const dragover = (e: DragEvent) => {
			if (!carriesFiles(e)) return
			e.preventDefault()
			if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
		}
		const drop = (e: DragEvent) => {
			if (!carriesFiles(e)) return
			e.preventDefault()
			const files = Array.from(e.dataTransfer?.files ?? [])
			const r = root.getBoundingClientRect()
			const inside =
				e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
			if (files.length === 0 || !inside) return
			const at = this.local(e)
			void (async () => {
				try {
					await this.importImageFiles(await readImageFiles(files), at)
				} finally {
					this.imports++
				}
			})()
		}
		root.addEventListener('pointerdown', handDown, true)
		window.addEventListener('pointerup', middleUp, true)
		window.addEventListener('paste', middlePaste, true)
		root.addEventListener('pointermove', handMove, true)
		root.addEventListener('pointerup', handUp, true)
		root.addEventListener('pointercancel', handCanceled, true)
		root.addEventListener('mousedown', middleDefault)
		root.addEventListener('auxclick', middleDefault)
		window.addEventListener('blur', handOff)
		document.addEventListener('visibilitychange', hidden)
		root.addEventListener('pointerdown', down)
		root.addEventListener('pointermove', move)
		root.addEventListener('pointerup', up)
		root.addEventListener('pointercancel', cancel)
		root.addEventListener('contextmenu', menu)
		root.addEventListener('wheel', wheel, { passive: false })
		document.addEventListener('dragover', dragover)
		document.addEventListener('drop', drop)
		document.addEventListener('pointerdown', outside, true)
		document.addEventListener('copy', copy)
		document.addEventListener('cut', cut)
		document.addEventListener('paste', paste)
		window.addEventListener('keydown', keydown)
		window.addEventListener('keyup', keyup)
		window.addEventListener('focusin', focusin, true)
		return () => {
			this.stopEdgeScroll()
			root.removeEventListener('pointerdown', handDown, true)
			window.removeEventListener('pointerup', middleUp, true)
			window.removeEventListener('paste', middlePaste, true)
			root.removeEventListener('pointermove', handMove, true)
			root.removeEventListener('pointerup', handUp, true)
			root.removeEventListener('pointercancel', handCanceled, true)
			root.removeEventListener('mousedown', middleDefault)
			root.removeEventListener('auxclick', middleDefault)
			window.removeEventListener('blur', handOff)
			document.removeEventListener('visibilitychange', hidden)
			root.removeEventListener('pointerdown', down)
			root.removeEventListener('pointermove', move)
			root.removeEventListener('pointerup', up)
			root.removeEventListener('pointercancel', cancel)
			root.removeEventListener('contextmenu', menu)
			root.removeEventListener('wheel', wheel)
			document.removeEventListener('dragover', dragover)
			document.removeEventListener('drop', drop)
			document.removeEventListener('pointerdown', outside, true)
			document.removeEventListener('copy', copy)
			document.removeEventListener('cut', cut)
			document.removeEventListener('paste', paste)
			window.removeEventListener('keydown', keydown)
			window.removeEventListener('keyup', keyup)
			window.removeEventListener('focusin', focusin, true)
		}
	}
}

/** True when the text size control shows the same thing for both. */
function sameShownSize(a: ShownTextSize, b: ShownTextSize): boolean {
	return (
		a.value === b.value &&
		a.placeholder === b.placeholder &&
		a.auto === b.auto &&
		a.canMinus === b.canMinus &&
		a.canPlus === b.canPlus
	)
}

/** The outcome of a command the page refused before the core saw it. */
function failedCommand(error: CommandOutcome['error']): CommandOutcome {
	return { ok: false, created: [], changed: [], deleted: [], error }
}

/** The outcome of a text that is not a command (design D11), with the message of the parser. */
function invalidCommand(error: unknown): CommandOutcome {
	const message = error instanceof Error ? error.message : String(error)
	return {
		ok: false,
		created: [],
		changed: [],
		deleted: [],
		error: { code: 'invalidCommand', message: `This is not a command: ${message}.`, pointer: '' },
	}
}

/** The reason of the refusal code of the server of an online board (change `online-images`). */
function serverReason(code: string): ImageReason {
	switch (code) {
		case 'too-large':
			return 'tooLarge'
		case 'unsupported':
			return 'unsupported'
		case 'unsafe':
			return 'unsafe'
		case 'quota-exceeded':
			return 'quota'
		case 'disk-low':
			return 'disk'
		case 'forbidden':
			return 'forbidden'
		default:
			return 'unreachable'
	}
}
