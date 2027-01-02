import {
	type PointerEvent,
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from 'react'
import { flushSync } from 'react-dom'
import type {
	DocumentColor,
	DocumentProperties,
	FrameRatio,
	LockState,
	MenuTarget,
	PageInfo,
	ShapeDef,
	SlideInfo,
	StackCommand,
	StackCommands,
	Stage,
	TextFamily,
	TextSizes,
	ToolColumn,
	ToolFamily,
} from '../core-pkg/board'
import type { AgentLiveState, HostAdapter } from '../host'
import { DEFAULT_LANGUAGE, type Key, type Language, translate } from '../i18n'
import { AvatarToolbar } from './AvatarToolbar'
import { AccountMenu } from './account/AccountMenu'
import { screenLanguage } from './account/language'
import { OwnerScreen } from './account/OwnerScreen'
import { SignInScreen } from './account/SignInScreen'
import { TrashScreen } from './account/TrashScreen'
import { AgentBadge } from './agent/AgentBadge'
import { handleAgentRequest } from './agent/liveRequests'
import { BadgeToolbar } from './BadgeToolbar'
import { BaseToolbar } from './BaseToolbar'
import {
	type Alert,
	type AvatarSession,
	type BadgeSession,
	type BaseSession,
	BoardGateway,
	type CompositionSession,
	type ConnectorStyleSession,
	type EditSession,
	type LockBarSession,
	type ShapeSession,
	type ShapeStyleSession,
	type StarSession,
	type TeamSession,
	type TextSession,
	type Transition,
} from './board/gateway'
import { type ImageRefusal, refusalKey, refusalLine } from './board/image'
import { platformNow } from './board/key-bindings'
import { modalDialogOpen } from './board/modal-dialog'
import { type NavigationMode, readNavigation, writeNavigation } from './board/navigation'
import { pathHint } from './board/path-hint'
import { boardMenu, pasteKeys, STACK_ITEMS, selectionMenu } from './board/stack-menu'
import { CompositionPalette } from './CompositionPalette'
import { ConnectorStyleToolbar } from './ConnectorStyleToolbar'
import { CardsDialog } from './cards/CardsDialog'
import {
	readSession,
	readSignInMarker,
	type SessionInfo,
	type SignInMarker,
	signOut,
	startAddress,
	storeName,
} from './collab/auth'
import { readCatalogue, readCatalogueFile } from './collab/catalogue'
import {
	type Facilitation,
	isLinkRefusal,
	OnlineClient,
	type OnlineState,
	onlineAddress,
	type Presence,
} from './collab/client'
import { documentsAddress } from './collab/documents'
import { rememberedName, rememberName } from './collab/guestName'
import { type LinkKind, newLink, readLinks, setLink } from './collab/links'
import { addOwner, readOwners, removeOwner } from './collab/owners'
import { displayName, heldByOthers, initials, ordered, visible } from './collab/presence'
import type { Role } from './collab/protocol'
import { ReconnectBanner } from './collab/ReconnectBanner'
import { importTemplate, readTemplate, readTemplates, saveTemplate } from './collab/templates'
import type { ServerLogo } from './collab/theme'
import { putThumbnail } from './collab/thumbnails'
import { exposeE2E, isE2E, isStarterRequested } from './e2e-hook'
import { ExportDialog, type ExportInfo } from './export/ExportDialog'
import { FollowStatus } from './facilitation/FollowStatus'
import { LeadButton } from './facilitation/LeadButton'
import { FrameNameField, type FrameNameSession } from './frames/FrameNameField'
import { type FrameSession, FrameToolbar } from './frames/FrameToolbar'
import { HelpDialog } from './help/HelpDialog'
import { LockBar } from './LockBar'
import { LaserLayer } from './laser/LaserLayer'
import type { LaserHand, LaserPointer } from './laser/LaserPointer'
import { ContextMenu } from './menu/ContextMenu'
import { Palette, type TileDrag } from './Palette'
import { PostItToolbar } from './PostItToolbar'
import { PageControl } from './pages/PageControl'
import { CursorLayer } from './presence/CursorLayer'
import { presenceColor } from './presence/colors'
import { HoldLayer } from './presence/HoldLayer'
import { PresenceList } from './presence/PresenceList'
import { PresentationMode, type PresentFrom } from './presentation/mode'
import { PresentationPanel } from './presentation/PresentationPanel'
import { PresentationView } from './presentation/PresentationView'
import { PropertiesDialog } from './properties/PropertiesDialog'
import { familyReferenceSize, TEXT_FAMILIES } from './properties/text-sizes'
import { runRender } from './render/run'
import { ShapeStyleToolbar } from './ShapeStyleToolbar'
import { ShapeToolbar } from './ShapeToolbar'
import { StarToolbar } from './StarToolbar'
import { LinkScreen } from './share/LinkScreen'
import { NameScreen } from './share/NameScreen'
import { ShareDialog } from './share/ShareDialog'
import { AgentSkillDialog } from './skill/AgentSkillDialog'
import { STARTER_KIND, starterDocument } from './starter'
import { TeamToolbar } from './TeamToolbar'
import { Toolbar } from './Toolbar'
import { type SaveStatus, TemplateAutosave } from './templates/autosave'
import { templateReason } from './templates/reasons'
import { TemplateScreen } from './templates/TemplateScreen'
import { type TemplateSections, TemplatesMenu } from './templates/TemplatesMenu'
import type { TextCodec } from './text/layout'
import { TextToolbar } from './text/TextToolbar'
import { TouchToolbar } from './touch/TouchToolbar'
import { useDeviceClass } from './touch/useDeviceClass'
import { ViewOnlyNotice } from './touch/ViewOnlyNotice'
import { ZoomControls } from './ZoomControls'

/** The default board background (V1) and the width of the column on its left that the palette
 * takes. */
const DEFAULT_BACKGROUND = '#f2f2f2'
const PALETTE_COLUMN = 128

/**
 * The reminder of the path shortcuts (change `edit-bezier-connectors`, design D8): centred at the
 * bottom of the board area, taking no pointer events.
 */
const PATH_HINT = {
	position: 'absolute',
	bottom: 16,
	left: '50%',
	transform: 'translateX(-50%)',
	padding: '4px 10px',
	borderRadius: 6,
	background: 'rgba(255, 255, 255, 0.92)',
	border: '1px solid #d0d5dd',
	color: '#333',
	fontSize: 12,
	whiteSpace: 'nowrap',
	pointerEvents: 'none',
} as const

/** The commands of the File group the template editor leaves out (change `personal-page-templates`,
 * design D10). */
const TEMPLATE_HIDDEN_COMMANDS: ReadonlySet<string> = new Set([
	'new-button',
	'open-button',
	'save-as-button',
	'properties-button',
])

/** The id of the Presentation panel, which the Presentation button controls (`aria-controls`). */
const PRESENTATION_PANEL_ID = 'presentation-panel'

/**
 * `host` is what the shell around the page gives (`main.tsx`): the desktop shell, or a plain browser.
 * `logo` is the logo of the online server's theme, for the screens shown in place of a board
 * (changes `server-theme`, `themed-sign-in-screens`).
 */
export function BoardPage({
	host,
	shell = false,
	logo,
	template = null,
}: {
	host: HostAdapter
	shell?: boolean
	logo?: Promise<ServerLogo | null>
	/** The id of the personal template the page edits (`/?template=<id>`, change
	 * `personal-page-templates`, design D10), or `null` for a board. */
	template?: string | null
}) {
	// The class of the device (change `mobile-touch`, design D1, D7): a phone and a tablet show
	// another set of bars; the desktop shell is always a desktop.
	const device = useDeviceClass(shell)
	const desktop = device === 'desktop'
	// The renders of the page, read by the e2e hook only (change `online-pan-fluidity`, design D5).
	const renderCount = useRef(0)
	renderCount.current += 1
	const deviceRef = useRef(device)
	deviceRef.current = device
	const svgRef = useRef<SVGSVGElement>(null)
	const areaRef = useRef<HTMLDivElement>(null)
	const pageRef = useRef<HTMLDivElement>(null)
	const barRef = useRef<HTMLDivElement>(null)
	const helpButtonRef = useRef<HTMLButtonElement>(null)
	const agentSkillButtonRef = useRef<HTMLButtonElement>(null)
	const gateway = useRef<BoardGateway | null>(null)
	useEffect(() => {
		gateway.current?.setDeviceClass(device)
		gateway.current?.setDeviceViewOnly(device === 'phone')
	}, [device])
	const [nonOverlap, setNonOverlap] = useState(true)
	const [memberNonOverlap, setMemberNonOverlap] = useState(true)
	const [scaleMembers, setScaleMembers] = useState(true)
	const [shadows, setShadows] = useState(true)
	const [grid, setGrid] = useState(false)
	const [snap, setSnap] = useState(false)
	const [guides, setGuides] = useState(true)
	const [definitions, setDefinitions] = useState<readonly ShapeDef[]>([])
	const [tool, setTool] = useState<string | null>(null)
	// The tool families the current page offers to the session (change `page-tool-sets`).
	const [tools, setTools] = useState<readonly ToolFamily[]>([])
	const [alertCode, setAlertCode] = useState<Alert | null>(null)
	const [imageRefusals, setImageRefusals] = useState<readonly ImageRefusal[]>([])
	// The code of a refused template insertion (change `insert-page-template`, design D3), shown in
	// the board's alert until the Templates menu opens again.
	const [insertRefusal, setInsertRefusal] = useState<string | null>(null)
	const [blockedWindow, setBlockedWindow] = useState<'document' | 'blank' | null>(null)
	const [session, setSession] = useState<EditSession | null>(null)
	const [frameName, setFrameName] = useState<FrameNameSession | null>(null)
	const [frameBar, setFrameBar] = useState<FrameSession | null>(null)
	const registerFrameName = useCallback((read: (() => string) | null) => {
		gateway.current?.setFrameNameReader(read)
	}, [])
	const [avatar, setAvatar] = useState<AvatarSession | null>(null)
	const [base, setBase] = useState<BaseSession | null>(null)
	const [starToolbar, setStarToolbar] = useState<StarSession | null>(null)
	const [badgeToolbar, setBadgeToolbar] = useState<BadgeSession | null>(null)
	const [teamToolbar, setTeamToolbar] = useState<TeamSession | null>(null)
	const [stages, setStages] = useState<readonly Stage[]>([])
	const [shapeToolbar, setShapeToolbar] = useState<ShapeSession | null>(null)
	const [textToolbar, setTextToolbar] = useState<TextSession | null>(null)
	const [composition, setComposition] = useState<CompositionSession | null>(null)
	const [shapeStyle, setShapeStyle] = useState<ShapeStyleSession | null>(null)
	const [connectorStyle, setConnectorStyle] = useState<ConnectorStyleSession | null>(null)
	/** A curve shows its path handles: the reminder of the path shortcuts (edit-bezier-connectors). */
	const [pathHandles, setPathHandles] = useState(false)
	// A selection of locked elements shows the lock bar instead of its formatting bars (changes
	// `shape-lock` and `lock-button-placement`, design D2).
	const [lockState, setLockState] = useState<LockState>('none')
	const [lockBar, setLockBar] = useState<LockBarSession | null>(null)
	const styleBars = lockState !== 'locked'
	// One unlocked element that no formatting bar serves (an image, a card, the legend) shows the
	// lock bar too, as Lock (change `lock-button-placement`, design D3).
	const formattingBar =
		textToolbar ??
		avatar ??
		frameBar ??
		connectorStyle ??
		base ??
		starToolbar ??
		teamToolbar ??
		badgeToolbar ??
		shapeToolbar ??
		shapeStyle ??
		composition
	const lockBarShown = lockBar !== null && (lockBar.locked || (lockBar.single && !formattingBar))
	// The zoom of the camera, published by the gateway: the controls keep no copy of the camera.
	const [zoom, setZoom] = useState(1)
	// What Undo and Redo of the touch toolbar can do (change `mobile-touch`, design D8).
	const [history, setHistory] = useState({ undo: 0, redo: 0 })
	const [textSelected, setTextSelected] = useState(false)
	// The pages of the document and the current one, published by the gateway (change `pages-ui`).
	const [pages, setPages] = useState<readonly PageInfo[]>([])
	const [currentPage, setCurrentPage] = useState('')
	// The board is drawn on the background of the current page (change `page-background`, D5).
	const background = pages.find((p) => p.id === currentPage)?.background ?? DEFAULT_BACKGROUND
	// The language of the window is published by the gateway (spec `i18n`, design D3): it follows
	// the document, and is English for a document that records none. The initial value is English,
	// because the page renders before the board is loaded.
	const [language, setLanguage] = useState<Language>(DEFAULT_LANGUAGE)
	const t = (key: Key) => translate(language, key)
	// The screens before an online board follow the browser (change `owner-auth`, design D8).
	const screenT = (key: Key) => translate(screenLanguage(navigator.language), key)
	// The Help dialog is page state too (change `help-dialog`, design D2 and D9): it never reaches
	// the gateway, the document or the history.
	const [helpOpen, setHelpOpen] = useState(false)
	const [skillOpen, setSkillOpen] = useState(false)
	// The live mode of the agents (change `agent-mcp`, design D7): the state the shell pushes, shown
	// by the Agent skill dialog. Never in the document or the history.
	const [agentLive, setAgentLive] = useState<AgentLiveState | null>(null)
	useEffect(() => {
		if (!host.agentLive) return
		let alive = true
		host.agentLive().then(
			(state) => {
				if (alive) setAgentLive(state)
			},
			() => undefined,
		)
		const stop = host.onAgentLive?.((state) => setAgentLive(state))
		return () => {
			alive = false
			stop?.()
		}
	}, [host])
	const liveSection = useMemo(() => {
		if (!agentLive) return undefined
		const follow = (answer: Promise<AgentLiveState> | undefined) => {
			answer?.then(setAgentLive, () => undefined)
		}
		return {
			state: agentLive,
			setEnabled: (enabled: boolean) => {
				// The switch follows the click at once; the shell's answer brings the token.
				setAgentLive((state) => (state ? { ...state, enabled } : state))
				follow(host.setAgentLive?.(enabled))
			},
			regenerate: () => follow(host.regenerateAgentToken?.()),
			disconnect: () => follow(host.disconnectAgents?.()),
			copy: (what: 'token' | 'config') => {
				void host.copyAgentText?.(what).catch(() => undefined)
			},
		}
	}, [agentLive, host])
	// The cards dialog (spec `unfix-cards`): page state like the Help dialog.
	const cardsButtonRef = useRef<HTMLButtonElement>(null)
	const [cardsOpen, setCardsOpen] = useState(false)
	// The Presentation panel (change `presentation-sequence`, design D9): page state like the cards
	// dialog, never in the document or the history.
	const presentationButtonRef = useRef<HTMLButtonElement>(null)
	const [presentationOpen, setPresentationOpen] = useState(false)
	const [slides, setSlides] = useState<readonly SlideInfo[]>([])
	const [transition, setTransition] = useState<Transition>('animated')
	// The document colours for the row of every colour picker, published by the gateway.
	const [paletteColors, setPaletteColors] = useState<readonly DocumentColor[]>([])
	// The cards dialog closes when the unFIX family stops being offered, and the Presentation panel
	// when the Presentation family does (change `page-tool-sets`, design D4).
	const offersUnfix = tools.includes('unfix')
	const offersPresentation = tools.includes('presentation')
	useEffect(() => {
		if (!offersUnfix) setCardsOpen(false)
	}, [offersUnfix])
	useEffect(() => {
		if (!offersPresentation) setPresentationOpen(false)
	}, [offersPresentation])
	// The panel and the cards dialog are docked on the same edge: opening one closes the other.
	const togglePresentation = useCallback(() => {
		if (modalDialogOpen()) return
		gateway.current?.endEdit()
		setCardsOpen(false)
		setPresentationOpen((open) => !open)
	}, [])
	// Going to a slide frames it in the part of the board the palette, the top bar, the panel and
	// the zoom controls leave, 12 pixels from each (design D7).
	const goToSlide = useCallback((slide: SlideInfo) => {
		const box = (selector: string) => document.querySelector(selector)?.getBoundingClientRect()
		const palette = box('[data-testid="palette"]')
		const bar = box('[data-testid="toolbar"]')
		const panel = box('[data-testid="presentation-panel"]')
		const zoom = box('[data-testid="zoom-controls"]')
		const left = (palette?.right ?? 0) + 12
		const top = (bar?.bottom ?? 0) + 12
		const right = (panel?.left ?? window.innerWidth) - 12
		const bottom = (zoom?.top ?? window.innerHeight) - 12
		gateway.current?.goToSlide(slide, { x: left, y: top, w: right - left, h: bottom - top })
	}, [])
	const reorderSlide = useCallback((id: string, index: number) => {
		gateway.current?.reorderSlide(id, index)
	}, [])
	// The presentation (change `presentation-mode`, design D1): one controller per page, created
	// once the gateway is ready. The Present button, the shortcut and the View menu start it; a
	// modal dialog owns the window, so nothing starts under one.
	const presentation = useRef<PresentationMode | null>(null)
	// While it runs the interface is hidden, not closed (design D4): `data-presenting` on the page.
	const [presenting, setPresenting] = useState(false)
	// The slide shown and the number of slides, published by the controller on every move.
	const [slidePosition, setSlidePosition] = useState({
		index: 0,
		total: 0,
		name: '',
		highlighter: false,
	})
	const present = useCallback((from: PresentFrom) => {
		if (modalDialogOpen()) return
		// Online, only an owner presents (change `facilitation`, design D5).
		const role = onlineClient.current?.role()
		if (role === 'guest' || role === 'reader') return
		presentation.current?.start(from)
	}, [])
	const presentFirst = useCallback(() => present('first'), [present])
	const readPresentation = useCallback(
		() =>
			presentation.current?.read() ?? {
				running: false,
				index: 0,
				slideId: null,
				slideName: '',
				total: 0,
				view: null,
				transitioning: false,
				highlighter: false,
				strokes: 0,
				strokesOnPage: 0,
			},
		[],
	)
	const chooseTransition = useCallback((value: Transition) => {
		gateway.current?.setTransition(value)
	}, [])
	const renameSlide = useCallback((id: string, name: string) => {
		gateway.current?.renameSlide(id, name)
	}, [])
	// Closing by the close button or by Escape gives the focus back to the Presentation button.
	const closePresentation = useCallback(() => {
		setPresentationOpen(false)
		requestAnimationFrame(() => presentationButtonRef.current?.focus())
	}, [])
	// The Properties dialog (spec `document-properties`, design D4): page state like the Help
	// dialog. Its fields start from the properties the gateway holds, read once when it opens.
	const propertiesButtonRef = useRef<HTMLButtonElement>(null)
	const [propertiesOpen, setPropertiesOpen] = useState(false)
	// The frame ratio of the document when the Properties dialog opened (change `frames`).
	const [frameRatio, setFrameRatio] = useState<FrameRatio>('16:9')
	const [properties, setProperties] = useState<DocumentProperties>({})
	const [documentColors, setDocumentColors] = useState<readonly DocumentColor[]>([])
	// The text sizes of the document when the Properties dialog opened (change `text-size-defaults`),
	// and the placeholder of each row, read from the definitions.
	const [textSizes, setTextSizes] = useState<TextSizes>({})
	const [textSizeReferences, setTextSizeReferences] = useState<Record<TextFamily, number>>(() =>
		referencesOf([]),
	)
	const [textCodec, setTextCodec] = useState<TextCodec | null>(null)
	// The Export dialog (spec `export`): page state like the Help dialog. It starts from what the
	// gateway reads when it opens (the box and the choices), and the Export key opens it too.
	const exportButtonRef = useRef<HTMLButtonElement>(null)
	const [exportOpen, setExportOpen] = useState(false)
	const [exportInfo, setExportInfo] = useState<ExportInfo | null>(null)
	const [exportable, setExportable] = useState(false)
	// The state of the link of an online page (change `online-client`); `null` for a local page.
	const [online, setOnline] = useState<OnlineState | null>(null)
	// The template editor (change `personal-page-templates`, design D10): the title of the template
	// once read, and whether its id is not a template of the owner.
	const [templateTitle, setTemplateTitle] = useState<string | null>(null)
	const [templateMissing, setTemplateMissing] = useState(false)
	// The saves of the template editor (design D10): the status of the top bar and the refusal of
	// the last save, if any.
	const [templateSave, setTemplateSave] = useState<SaveStatus | null>(null)
	const [templateRefusal, setTemplateRefusal] = useState<string | null>(null)
	// The presence of the participants of an online board (change `presence`, design D6).
	const [presence, setPresence] = useState<Presence | null>(null)
	// The facilitation of an online board (change `facilitation`, design D6), and whether the page
	// joined as an owner, who may lead.
	const [facilitation, setFacilitation] = useState<Facilitation | null>(null)
	const [onlineOwner, setOnlineOwner] = useState(false)
	// A reader of an online board: its tablet shows no touch toolbar (change `mobile-touch`, D7).
	const [reader, setReader] = useState(false)
	// The page opens an online board, and the role its server confirmed: `null` while the join
	// awaits its role (change `page-tool-sets`, design D3 and D6).
	const [onlineMode, setOnlineMode] = useState(false)
	const [onlineRole, setOnlineRole] = useState<Role | null>(null)
	// The column of the tool set this session follows (design D3): Owner for a local document and
	// an online owner, Participants for a guest, none for a reader, a join awaiting its role and a
	// phone (view only).
	const toolColumn: ToolColumn | null =
		device === 'phone'
			? null
			: !onlineMode || onlineRole === 'owner'
				? 'owner'
				: onlineRole === 'guest'
					? 'participants'
					: null
	const toolColumnRef = useRef(toolColumn)
	toolColumnRef.current = toolColumn
	useEffect(() => {
		gateway.current?.setToolColumn(toolColumn)
	}, [toolColumn])
	// Page management is offered for a confirmed capability only (design D6): a local document
	// that is not view only, and an online board whose server confirmed the owner role.
	const pageOps = device !== 'phone' && (!onlineMode || onlineRole === 'owner')
	// A guest or a reader of an online board cannot export (change `online-client`, design D7).
	const [exportRefused, setExportRefused] = useState(false)
	// The session of an online page on its server (change `owner-auth`, design D8).
	const [account, setAccount] = useState<SessionInfo | null>(null)
	// The marker of a refused or failed sign-in, read once from the address and removed from it.
	const [signInMarker, setSignInMarker] = useState<SignInMarker | null>(null)
	// The join of a guest link waits for a name (change `guest-links`, design D7): the function
	// that joins with it, while the name screen is shown.
	const [nameRequest, setNameRequest] = useState<((name: string) => void) | null>(null)
	// The Share dialog of a signed-in owner (change `guest-links`, design D7): page state, never in
	// the document or the history. `ownerJoined` is true once a welcome gave the owner role with an
	// account.
	const [shareOpen, setShareOpen] = useState(false)
	// The Templates menu (change `insert-page-template`, design D6) and its button.
	const [templatesOpen, setTemplatesOpen] = useState(false)
	const templatesButtonRef = useRef<HTMLButtonElement>(null)
	const [ownerJoined, setOwnerJoined] = useState(false)
	const shareButtonRef = useRef<HTMLButtonElement>(null)
	// The client of an online page, for the account actions (change `owner-auth`).
	const onlineClient = useRef<OnlineClient | null>(null)
	const exportRefusedRef = useRef(false)
	const [alertName, setAlertName] = useState<string | null>(null)
	// The context menu of the board (change `stacking-order`, design D8): page state, opened by the
	// gateway at a client point, with the availability of the four commands read when it opens.
	const [contextMenu, setContextMenu] = useState<{
		at: { x: number; y: number }
		commands: StackCommands
		/** The menu of the selection or the board menu (change `board-context-menu`, design D1). */
		target: MenuTarget
		/** The board is read-only: the menus show only what changes nothing (design D7). */
		readOnly: boolean
		/** The clipboard holds nothing the board can paste, as the desktop app knows (D5). */
		pasteKnownEmpty: boolean
	} | null>(null)
	// The menus opened so far: a late answer of the clipboard updates only the menu that asked.
	const menuCount = useRef(0)
	const contextMenuOpen = useRef(false)
	const openContextMenu = useCallback(
		(at: { x: number; y: number }, target: MenuTarget) => {
			const g = gateway.current
			const commands = g?.stackCommands()
			if (!g || !commands || modalDialogOpen()) return
			contextMenuOpen.current = true
			const opened = ++menuCount.current
			setContextMenu({ at, commands, target, readOnly: g.readOnly(), pasteKnownEmpty: false })
			// Where the clipboard is read without asking (the desktop app), Paste turns disabled once
			// the shell answers that it holds nothing to paste; a browser would prompt, so it never asks.
			if (host.peeksClipboard)
				void host.readClipboard().then((read) => {
					if (read === 'refused' || g.pastes(read) || menuCount.current !== opened) return
					setContextMenu((menu) => menu && { ...menu, pasteKnownEmpty: true })
				})
		},
		[host],
	)
	const closeContextMenu = useCallback(() => {
		contextMenuOpen.current = false
		setContextMenu(null)
	}, [])
	const chooseStackCommand = useCallback(
		(command: string) => {
			closeContextMenu()
			const g = gateway.current
			if (!g) return
			// The lock command (change `shape-lock`, design D4) and Delete (`board-context-menu`, D4).
			if (command === 'lock') g.setLocked()
			else if (command === 'delete') g.deleteSelection()
			// The clipboard commands (change `board-context-menu`, design D4): what their shortcuts do,
			// the clipboard written through the host. Cut deletes only once the write succeeded.
			else if (command === 'copy') {
				const text = g.copyText()
				if (text !== undefined) void host.writeClipboardText(text)
			} else if (command === 'cut') {
				const text = g.copyText()
				if (text !== undefined)
					void host.writeClipboardText(text).then((written) => {
						if (written) g.deleteSelection()
					})
			} else if (command === 'duplicate') g.duplicate()
			// Paste reads the clipboard through the host and lands where the menu was opened (D5).
			else if (command === 'paste') {
				const at = g.menuPoint() ?? undefined
				void host.readClipboard().then((read) => g.pasteFromHost(read, at))
			}
			// The view commands of the board menu, as their keys run them.
			else if (command === 'selectAll') g.selectAll()
			else if (command === 'fitContent') g.fitContent()
			else if (command === 'zoomReset') g.zoomTo(1)
			else if (STACK_ITEMS.some((item) => item.id === command)) g.arrange(command as StackCommand)
		},
		[closeContextMenu, host],
	)

	// The laser pointer is session state of the page too (`laser-pointer`, design D6): its state
	// lives in a ref as well, so that the test hook reads the value of the click that just ran.
	const [laser, setLaser] = useState(false)
	// The permanent Hand tool (change `hand-tool`, design D3): session state, never stored.
	const [handTool, setHandTool] = useState(false)
	// The navigation mode of the wheel (change `mouse-wheel-zoom`, design D2).
	// Read once from the local profile; the state still holds for the page when the storage is
	// blocked (design D2).
	const [navigation, setNavigation] = useState<NavigationMode>(() =>
		readNavigation(browserStorage()),
	)
	// The laser asks the temporary Hand before it takes a press or Space (`mouse-wheel-zoom`).
	const laserHand = useMemo<LaserHand>(
		() => ({
			active: () => gateway.current?.handActive() ?? false,
			takesSpace: (target) => gateway.current?.handTakesSpace(target) ?? false,
		}),
		[],
	)
	const navigationRef = useRef(navigation)
	useEffect(() => {
		navigationRef.current = navigation
		gateway.current?.setNavigation(navigation)
	}, [navigation])
	const chooseNavigation = (mode: NavigationMode) => {
		setNavigation(mode)
		writeNavigation(browserStorage(), mode)
	}
	const laserOn = useRef(false)
	const laserPointer = useRef<LaserPointer | null>(null)
	const setLaserMode = (on: boolean) => {
		// Entering the mode closes an open text exactly as Escape does, and keeps its undo step.
		if (on) gateway.current?.endEdit()
		// The laser and the Hand tool exclude each other (change `hand-tool`, design D3).
		if (on) gateway.current?.setHandTool(false)
		laserOn.current = on
		setLaser(on)
	}
	const leaveLaser = useCallback(() => {
		laserOn.current = false
		setLaser(false)
	}, [])
	const leaveLaserRef = useRef(leaveLaser)
	const registerLaserPointer = useCallback((pointer: LaserPointer | null) => {
		laserPointer.current = pointer
	}, [])
	const readLaser = useCallback(() => {
		// During a presentation the laser is the one the presentation draws (change
		// `presentation-mode`, design D9).
		const presented = presentation.current?.laserRead() ?? null
		const counts = presented ?? laserPointer.current?.read()
		return {
			on: laserOn.current || presented !== null,
			...counts,
			trailPoints: counts?.trailPoints ?? 0,
			rings: counts?.rings ?? 0,
		}
	}, [])

	useEffect(() => {
		document.documentElement.lang = language
	}, [language])

	// Opening Help, Properties or Export replaces the cards dialog: one dialog at a time, and the
	// cards dialog is the only one the page can leave open under another command (spec
	// `unfix-cards`, "Another dialog replaces the cards dialog"). The focus goes to the new dialog.
	const openHelp = useCallback(() => {
		setCardsOpen(false)
		setHelpOpen(true)
	}, [])

	// The `?` key opens the dialog when nothing else owns the keyboard (change `help-dialog`,
	// design D2): not in a text being edited, not in a field, not while the laser pointer is on and
	// not with a modal dialog already open. It reads `event.key`, so an AZERTY keyboard works as
	// well.
	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			if (event.key !== '?') return
			if (helpOpen || laser || session !== null) return
			if (modalDialogOpen()) return
			const target = event.target
			if (target instanceof Element) {
				if (target instanceof HTMLElement && target.isContentEditable) return
				if (target.closest('input, textarea, select, [contenteditable="true"]')) return
			}
			openHelp()
		}
		window.addEventListener('keydown', onKey)
		return () => window.removeEventListener('keydown', onKey)
	}, [helpOpen, laser, session, openHelp])

	// Closing the dialog gives the focus back to the Help button, whatever opened it: the native
	// focus restoration goes to the body for the `?` key and for the menu (design D1).
	const closeHelp = useCallback(() => {
		setHelpOpen(false)
		requestAnimationFrame(() => helpButtonRef.current?.focus())
	}, [])

	// The drag of a palette tile onto the board (change `palette-drag-drop`, design D4): the palette
	// reports the pointer, the gateway decides where it is and the core places; no state is set
	// here, so that no pointer move renders the page.
	const tileDrag = useMemo<TileDrag>(
		() => ({
			get distance() {
				return gateway.current?.dragDistance() ?? Number.POSITIVE_INFINITY
			},
			onMove: (kind, pointer) => gateway.current?.paletteDrag(kind, pointer),
			onDrop: (kind, pointer) => gateway.current?.paletteDrop(kind, pointer),
			onCancel: () => gateway.current?.paletteDragEnd(),
		}),
		[],
	)

	// The Cards command is a toggle (spec `unfix-cards`): it opens the dialog when it is closed and
	// closes it when it is open. A text still being typed ends as it does for any other press on
	// the palette. Closing gives the focus back to the Cards button, unless a modal dialog has
	// taken it in the meantime (Help, Properties or Export replacing the cards dialog).
	const toggleCards = useCallback(() => {
		if (modalDialogOpen()) return
		gateway.current?.endEdit()
		setPresentationOpen(false)
		setCardsOpen((open) => !open)
	}, [])
	const closeCards = useCallback(() => {
		setCardsOpen(false)
		// The Presentation panel that replaced the dialog keeps the focus it took.
		requestAnimationFrame(() => {
			if (modalDialogOpen() || document.activeElement?.closest('.presentation-panel')) return
			cardsButtonRef.current?.focus()
		})
	}, [])

	// The Agent skill command (change `agent-skill`, design D8): one dialog at a time; a text being
	// typed ends first, as for the other buttons of the bar. Closing gives the focus back to the
	// button.
	// The agent badge opens the same dialog at its Live mode section, and takes the focus back
	// (change `agent-mcp`, design D7).
	const agentBadgeRef = useRef<HTMLButtonElement>(null)
	const skillFromBadge = useRef(false)
	const openSkill = useCallback(() => {
		if (modalDialogOpen()) return
		gateway.current?.endEdit()
		setCardsOpen(false)
		skillFromBadge.current = false
		setSkillOpen(true)
	}, [])
	const openSkillFromBadge = useCallback(() => {
		if (modalDialogOpen()) return
		gateway.current?.endEdit()
		setCardsOpen(false)
		skillFromBadge.current = true
		setSkillOpen(true)
	}, [])
	const closeSkill = useCallback(() => {
		setSkillOpen(false)
		const target = skillFromBadge.current ? agentBadgeRef : agentSkillButtonRef
		requestAnimationFrame(() => (target.current ?? agentSkillButtonRef.current)?.focus())
	}, [])

	// The Properties command: one dialog at a time, filled with the properties of the document.
	const openProperties = useCallback(() => {
		// A guest or a reader of an online board has no access to the document settings.
		if (modalDialogOpen() || exportRefusedRef.current) return
		setCardsOpen(false)
		setProperties(gateway.current?.properties() ?? {})
		setFrameRatio(gateway.current?.frameRatio() ?? '16:9')
		setDocumentColors(gateway.current?.documentColors() ?? [])
		setTextSizes(gateway.current?.textSizes() ?? {})
		setTextSizeReferences(referencesOf(gateway.current?.definitions ?? []))
		setPropertiesOpen(true)
	}, [])

	// The Export command: one dialog at a time, only when there is something to export. The gateway
	// ends an open text edit and reads the box and the choices (spec `export`).
	const openExport = useCallback((frameId?: unknown) => {
		if (modalDialogOpen() || exportRefusedRef.current) return
		// A button passes its event: only a string names the frame to open the dialog on.
		const info = gateway.current?.exportInfo(typeof frameId === 'string' ? frameId : undefined)
		if (!info) return
		setCardsOpen(false)
		setExportInfo(info)
		setExportOpen(true)
	}, [])

	// Closing the dialog gives the focus back to the Export button.
	const closeExport = useCallback(() => {
		setExportOpen(false)
		requestAnimationFrame(() => exportButtonRef.current?.focus())
	}, [])

	// Closing the dialog (Apply, Cancel, Escape) gives the focus back to the Properties button.
	const closeProperties = useCallback(() => {
		setPropertiesOpen(false)
		requestAnimationFrame(() => propertiesButtonRef.current?.focus())
	}, [])

	const applyProperties = useCallback(
		(values: {
			title?: string
			author?: string
			description?: string
			language?: Language
			frameRatio?: FrameRatio
			documentColors?: DocumentColor[]
			textSizes?: TextSizes
		}) => {
			const {
				language: chosen,
				frameRatio: ratio,
				documentColors: colors,
				textSizes: sizes,
				...properties
			} = values
			gateway.current?.setProperties(properties)
			// The colours and the text sizes of one Apply are one undo step (text-size-defaults, D3).
			if (colors || sizes) gateway.current?.applyDocumentStyle({ colors, textSizes: sizes })
			if (chosen) gateway.current?.setLanguage(chosen)
			if (ratio) gateway.current?.setFrameRatio(ratio)
		},
		[],
	)

	// The bar publishes its own bottom on the page, so that the palette starts below it whichever
	// height it takes: one row, or the Display group wrapped under the File group (design D2).
	useLayoutEffect(() => {
		const bar = barRef.current
		const page = pageRef.current
		if (!bar || !page) return
		const publish = () => {
			const box = bar.getBoundingClientRect()
			page.style.setProperty('--top-bar-bottom', `${Math.round(box.bottom + 6)}px`)
		}
		publish()
		const observer = new ResizeObserver(publish)
		observer.observe(bar)
		return () => observer.disconnect()
	}, [])

	useEffect(() => {
		const root = svgRef.current
		if (!root) return
		let detach: (() => void) | undefined
		let unsubscribe: (() => void) | undefined
		let client: OnlineClient | undefined
		let cancelled = false
		let stopTemplate: (() => void) | undefined
		const created = BoardGateway.create(root, host)
		const initial = host.initialFile()
		// The job of a render window (change `agent-render`): `null` in every other window.
		const job = host.renderJob()
		Promise.all([created, initial, job]).then(([c, file, renderJob]) => {
			if (cancelled) return
			gateway.current = c
			c.setDeviceClass(deviceRef.current)
			c.setDeviceViewOnly(deviceRef.current === 'phone')
			c.setToolColumn(toolColumnRef.current)
			c.setNavigation(navigationRef.current)
			setDefinitions(c.definitions)
			setStages(c.stages)
			setTextCodec(c.textCodec())
			unsubscribe = c.subscribe((s) => {
				setNonOverlap(s.nonOverlap)
				setMemberNonOverlap(s.memberNonOverlap)
				setScaleMembers(s.scaleMembers)
				setShadows(s.shadows)
				setGrid(s.grid)
				setSnap(s.snap)
				setGuides(s.guides)
				setTool(s.tool)
				setTools(s.tools)
				setAlertCode(s.alert)
				setAlertName(s.alertName)
				setExportable(s.exportable)
				setImageRefusals(s.imageRefusals)
				setBlockedWindow(s.blockedWindow)
				setSession(s.editing)
				setFrameName(s.frameName)
				setFrameBar(s.frame)
				setAvatar(s.avatar)
				setBase(s.base)
				setStarToolbar(s.star)
				setBadgeToolbar(s.badge)
				setTeamToolbar(s.team)
				setShapeToolbar(s.shape)
				setTextToolbar(s.text)
				setComposition(s.composition)
				setShapeStyle(s.shapeStyle)
				setConnectorStyle(s.connectorStyle)
				setPathHandles(s.pathHandles)
				setLockState(s.lockState)
				setLockBar(s.lockBar)
				setZoom(s.zoom)
				setHistory(s.history)
				setTextSelected(s.textSelected)
				setLanguage(s.language)
				setPages(s.pages)
				setCurrentPage(s.currentPage)
				setSlides(s.slides)
				setTransition(s.transition)
				setPaletteColors(s.documentColors)
			})
			detach = c.attach()
			c.setExportOpener(openExport)
			presentation.current = new PresentationMode({
				board: {
					slides: () => c.presentationSlides(),
					currentPage: () => c.currentPage(),
					switchPage: (id) => c.switchPage(id),
					selection: () => c.selection(),
					visible: () => c.visibleBox(),
					endEdit: () => c.endEdit(),
					setView: (view) => c.setViewOverride(view),
					transition: () => c.transition(),
				},
				host,
				screen: () => ({ w: window.innerWidth, h: window.innerHeight }),
				// Starting turns the laser pointer mode off (spec `laser-pointer`).
				onStart: () => {
					leaveLaserRef.current()
					setPresenting(true)
				},
				// The interface comes back before the focus is given back to the element that had it.
				onEnd: () => flushSync(() => setPresenting(false)),
				// The others follow the presenter's slides (change `facilitation`, design D5).
				onSlide: (frame) => onlineClient.current?.present(frame),
				onChange: () => {
					const state = presentation.current?.read()
					if (state)
						setSlidePosition({
							index: state.index,
							total: state.total,
							name: state.slideName,
							highlighter: state.highlighter,
						})
				},
			})
			c.setPresentOpener(present)
			c.setHandToolListener(setHandTool)
			c.setContextMenu({ open: openContextMenu, isOpen: () => contextMenuOpen.current })
			// A window opened for a document starts on it; a window without a file starts on the
			// starting board (one Base, framed once), except the test hook alone, which stays empty.
			if (renderJob) {
				void runRender(c, renderJob, host, file !== null && c.openInitial(file))
				return
			}
			// A page opened with an online board address joins it: the welcome seeds the board
			// (collab-spike, design D6). Any other page stays local.
			const online = file ? null : onlineAddress(window.location.search)
			const transport = host.boardTransport
			if (file) c.openInitial(file)
			else if (template !== null) {
				// The template editor (design D10): a local session seeded from the template's file,
				// once the session of the owner is known; the hook is ready once it is open.
				const fetcher = (input: string, init?: RequestInit) => fetch(input, init)
				void readSession(fetcher).then(async (info) => {
					if (cancelled) return
					setAccount(info)
					if (!info.signedIn) return setOnline('sign-in-required')
					const csrf = info.csrf ?? ''
					const [read, listed] = await Promise.all([
						readTemplate(fetcher, csrf, template),
						readTemplates(fetcher, csrf),
					])
					if (cancelled) return
					if ('refused' in read) return setTemplateMissing(true)
					// No frame in a template (design D9): a paste leaves the frames out.
					c.setFramesAllowed(false)
					c.openInitial({ name: `${template}.ttufx`, bytes: read.bytes })
					// Every change of the document is saved to the template, Save at once.
					const saves = new TemplateAutosave(
						async () => {
							const bytes = await c.pageTemplateFile(c.currentPage(), { endEdit: false })
							if (bytes === 'imagesLoading') return bytes
							const answer = await saveTemplate(fetcher, csrf, template, bytes)
							return 'refused' in answer ? answer.refused : null
						},
						(status, refusal) => {
							if (cancelled) return
							setTemplateSave(status)
							setTemplateRefusal(refusal)
						},
					)
					c.setSaveHandler(() => saves.now())
					c.setHiddenCommands(TEMPLATE_HIDDEN_COMMANDS)
					const stopChanges = c.onDelta((delta) => {
						if (delta.patch) saves.changed()
					})
					stopTemplate = () => {
						stopChanges()
						saves.stop()
					}
					const entry =
						'refused' in listed ? undefined : listed.templates.find((e) => e.id === template)
					setTemplateTitle(entry?.title ?? '')
					exposeE2E(c, readLaser, readPresentation, () => renderCount.current)
				})
				return
			} else if (online && transport) {
				setOnlineMode(true)
				const start = (address: string) => {
					const joining = new OnlineClient(c, address, transport)
					client = joining
					onlineClient.current = joining
					joining.onChange(() => {
						setOnline(joining.state())
						const role = joining.role()
						setOwnerJoined(role === 'owner' && joining.account() !== null)
						setOnlineOwner(role === 'owner')
						setReader(role === 'reader')
						setOnlineRole(role)
						exportRefusedRef.current = role === 'guest' || role === 'reader'
						setExportRefused(exportRefusedRef.current)
						c.setSaveRefused(exportRefusedRef.current)
					})
					// The pointers are not copied: the cursor layer reads them from the client (design D4).
					joining.onPresence((p) => setPresence({ ...p, peers: [...p.peers] }))
					joining.onFacilitation(setFacilitation)
				}
				const params = new URLSearchParams(window.location.search)
				if (params.get('guest') !== null) {
					// A guest link joins once its user gave a name, remembered in the browser.
					setNameRequest(() => (name: string) => {
						rememberName(browserStorage(), name)
						setNameRequest(null)
						if (!cancelled)
							start(onlineAddress(window.location.search, window.location, name) ?? online)
					})
				} else {
					start(online)
					const marker = readSignInMarker(window.location, (address) =>
						window.history.replaceState(window.history.state, '', address),
					)
					if (marker) setSignInMarker(marker)
					const fetcher = (input: string, init?: RequestInit) => fetch(input, init)
					void readSession(fetcher).then((info) => {
						if (cancelled) return
						setAccount(info)
						// The editor of a signed-in owner sends the preview of the first page (change
						// `board-thumbnails`, design D2); the client starts it once joined as owner.
						const csrf = info.signedIn ? info.csrf : undefined
						if (!csrf) return
						const board = boardName(window.location.search)
						onlineClient.current?.sendThumbnails({
							key: () => c.firstPageKey(),
							draw: () => c.firstPageThumbnail(),
							upload: (rev, png) => putThumbnail(fetcher, csrf, board, rev, png),
						})
					})
				}
			} else if (isE2E() && !isStarterRequested()) c.seed({ shapes: [] })
			else {
				// The starting Base is a Strongly Aligned Base, at the default size of its own row.
				const base = c.definitions.find((d) => d.key === STARTER_KIND)
				if (base) {
					c.seed(starterDocument(base.defaultSize, STARTER_KIND))
					c.startBoard(base.defaultSize)
				}
			}
			exposeE2E(c, readLaser, readPresentation, () => renderCount.current)
		})
		return () => {
			cancelled = true
			detach?.()
			unsubscribe?.()
			client?.close()
			stopTemplate?.()
		}
	}, [host, readLaser, readPresentation, openExport, openContextMenu, present, template])

	// The requests of the agents for this window (change `agent-mcp`, design D7): answered through
	// the gateway, like any input. The web host never delivers one.
	useEffect(
		() => host.onAgentRequest?.((request) => handleAgentRequest(gateway.current, request)),
		[host],
	)

	// The menu commands that have no key (spec `desktop-shell`, "A menu command with no key reaches
	// the page through a typed command channel"): the host delivers them already checked, and the
	// gateway acts on them. The web host never delivers one.
	// While a presentation runs, the page ignores every command of the channel (change
	// `presentation-mode`, design D6).
	useEffect(
		() =>
			host.onCommand((command) => {
				if (presentation.current?.isRunning()) return
				gateway.current?.command(command)
			}),
		[host],
	)

	// The display name and Sign out are account actions, never document changes (design D8).
	const fetcher = (input: string, init?: RequestInit) => fetch(input, init)
	const renameAccount = async (name: string): Promise<string | null> => {
		const csrf = account?.csrf
		if (!csrf) return null
		const kept = await storeName(fetcher, csrf, name)
		if (kept !== null) setAccount((a) => (a ? { ...a, name: kept } : a))
		return kept
	}
	const signOutAccount = async () => {
		const csrf = account?.csrf
		if (!csrf || !(await signOut(fetcher, csrf))) return
		onlineClient.current?.close()
		setAccount((a) => (a ? { signedIn: false, providers: a.providers } : a))
		setOnline('sign-in-required')
	}
	// The links of the board of the page, through the routes of a signed-in owner (design D7).
	const csrf = account?.signedIn ? account.csrf : undefined
	const readShared = useCallback(
		() =>
			csrf === undefined
				? Promise.resolve(null)
				: readLinks((input, init) => fetch(input, init), csrf, boardName(window.location.search)),
		[csrf],
	)
	const setShared = useCallback(
		(kind: LinkKind, shared: string[]) =>
			csrf === undefined
				? Promise.resolve(null)
				: setLink(
						(input, init) => fetch(input, init),
						csrf,
						boardName(window.location.search),
						kind,
						shared,
					),
		[csrf],
	)
	const regenerateShared = useCallback(
		(kind: LinkKind) =>
			csrf === undefined
				? Promise.resolve(null)
				: newLink(
						(input, init) => fetch(input, init),
						csrf,
						boardName(window.location.search),
						kind,
					),
		[csrf],
	)
	// The owners of the board, through the same routes' session (change `co-owners`, design D5).
	const readBoardOwners = useCallback(
		() =>
			csrf === undefined
				? Promise.resolve({ refused: 'forbidden' })
				: readOwners((input, init) => fetch(input, init), csrf, boardName(window.location.search)),
		[csrf],
	)
	const addBoardOwner = useCallback(
		(email: string) =>
			csrf === undefined
				? Promise.resolve({ refused: 'forbidden' })
				: addOwner(
						(input, init) => fetch(input, init),
						csrf,
						boardName(window.location.search),
						email,
					),
		[csrf],
	)
	const removeBoardOwner = useCallback(
		(id: number) =>
			csrf === undefined
				? Promise.resolve({ refused: 'forbidden' })
				: removeOwner(
						(input, init) => fetch(input, init),
						csrf,
						boardName(window.location.search),
						id,
					),
		[csrf],
	)
	const canShare = online === 'joined' && ownerJoined && csrf !== undefined
	// The title of the template editor in the top bar, with the word "Template" (design D10).
	const templateHeading =
		template !== null && templateTitle !== null ? (
			<span className="template-heading">
				<span className="template-name" data-testid="template-name">
					{templateTitle || screenT('templates.untitled')}
				</span>
				<span className="template-label" data-testid="template-label">
					{screenT('templates.label')}
				</span>
				{templateSave && (
					<span className="template-status" data-testid="template-status" role="status">
						{screenT(
							templateSave === 'saving'
								? 'templates.saving'
								: templateSave === 'saved'
									? 'templates.saved'
									: 'templates.notSaved',
						)}
					</span>
				)}
			</span>
		) : null
	// The notice of the board (change `personal-page-templates`, design D13): a polite live region,
	// cleared after a few seconds; never in the document or the history.
	const [notice, setNotice] = useState<string | null>(null)
	useEffect(() => {
		if (notice === null) return
		const timer = setTimeout(() => setNotice(null), 8000)
		return () => clearTimeout(timer)
	}, [notice])
	// Export as template (design D13): a snapshot of the page sent as a new personal template of the
	// signed-in owner; offered where the owner may share, nothing enters the history.
	const exportTemplate = async (id: string) => {
		const c = gateway.current
		if (!c || csrf === undefined) return
		const name = pages.find((p) => p.id === id)?.name ?? ''
		const refused = (code: string) =>
			setNotice(t('templates.exportRefused').replace('{reason}', t(templateReason(code))))
		const bytes = await c.pageTemplateFile(id)
		if (bytes === 'imagesLoading') return refused(bytes)
		const answer = await importTemplate(fetcher, csrf, bytes)
		if ('refused' in answer) return refused(answer.refused)
		setNotice(t('templates.exported').replace('{page}', name))
	}
	// The Templates menu reads both lists each time it opens (design D6): the catalogue in its
	// order, the personal templates the last changed first.
	// biome-ignore lint/correctness/useExhaustiveDependencies: `fetcher` and `t` are rebuilt each render; the lists depend on the session and the language.
	const loadTemplates = useCallback(async (): Promise<TemplateSections> => {
		if (csrf === undefined) return { server: [], mine: [] }
		const [catalogue, mine] = await Promise.all([
			readCatalogue(fetcher, csrf),
			readTemplates(fetcher, csrf),
		])
		return {
			server:
				'refused' in catalogue
					? []
					: catalogue.templates.map((e) => ({ id: e.id, name: e.title || e.page })),
			mine:
				'refused' in mine
					? []
					: mine.templates.map((e) => ({ id: e.id, name: e.title || t('templates.untitled') })),
		}
	}, [csrf, language])
	const closeTemplates = useCallback(() => setTemplatesOpen(false), [])
	// Choosing a template (design D3): its file read from the catalogue or the owner's templates,
	// then inserted as a new page by the gateway.
	const insertTemplate = async (source: 'server' | 'mine', id: string) => {
		const c = gateway.current
		if (!c || csrf === undefined) return
		const read =
			source === 'server'
				? await readCatalogueFile(fetcher, csrf, id)
				: await readTemplate(fetcher, csrf, id)
		if ('refused' in read) return setInsertRefusal(read.refused)
		setInsertRefusal(await c.insertTemplate(read.bytes))
	}
	const openShare = useCallback(() => {
		setCardsOpen(false)
		setShareOpen(true)
	}, [])
	const closeShare = useCallback(() => {
		setShareOpen(false)
		requestAnimationFrame(() => shareButtonRef.current?.focus())
	}, [])

	// The list of the participants of an online board (change `presence`, design D7).
	const presenceList = (() => {
		if (!presence || presence.peers.length === 0) return null
		const { shown, more } = visible(ordered(presence.peers, presence.self))
		const avatars = shown.map((peer) => {
			const name = displayName(peer, t)
			return {
				id: peer.participant,
				label:
					peer.participant === presence.self ? t('presence.you').replace('{name}', name) : name,
				initials: initials(peer.name ?? '', peer.role),
				color: presenceColor(peer.color),
				you: peer.participant === presence.self,
			}
		})
		const own = avatars.find((a) => a.you)
		return (
			<PresenceList
				label={t('presence.list')}
				avatars={avatars}
				// The own avatar of a signed-in owner opens the account menu (change `online-top-bar`,
				// design D4).
				self={
					online === 'joined' && own
						? accountMenu(t, { initials: own.initials, color: own.color })
						: undefined
				}
				more={
					more > 0
						? { label: t('presence.more').replace('{n}', String(more)), text: `+${more}` }
						: null
				}
			/>
		)
	})()
	// The presentation of another participant is followed slide by slide (change `facilitation`,
	// design D5).
	const followedSlide = facilitation?.slide ?? null
	useEffect(() => {
		if (followedSlide) presentation.current?.follow(followedSlide)
		else presentation.current?.stopFollowing()
	}, [followedSlide])
	// The Lead button of an owner and the follow status of the others (change `facilitation`,
	// design D6).
	const leadButton =
		online === 'joined' && onlineOwner ? (
			<LeadButton
				label={t('facilitation.lead')}
				pressed={facilitation?.selfLeads ?? false}
				onToggle={(on) => onlineClient.current?.lead(on)}
			/>
		) : null
	const followStatus = facilitation?.leader ? (
		<FollowStatus
			text={t('facilitation.following').replace('{name}', displayName(facilitation.leader, t))}
		/>
	) : null
	// The others whose pointers may be shown (design D7); the cursor layer places them on its own,
	// so that a received pointer renders no page (change `online-pan-fluidity`, design D4).
	const pointerOwners = useMemo(
		() =>
			!presence
				? []
				: presence.peers
						.filter((peer) => peer.participant !== presence.self)
						.map((peer) => ({
							id: peer.participant,
							label: displayName(peer, (key: Key) => translate(language, key)),
							color: presenceColor(peer.color),
						})),
		[presence, language],
	)
	const pointerPositions = useCallback(
		() => onlineClient.current?.presence().cursors ?? new Map(),
		[],
	)
	const subscribePointers = useCallback(
		(listener: () => void) => onlineClient.current?.onCursors(listener) ?? (() => {}),
		[],
	)
	const boardCamera = useCallback(() => gateway.current?.camera() ?? { x: 0, y: 0, zoom: 1 }, [])
	const subscribeCamera = useCallback((listener: () => void) => {
		const c = gateway.current
		if (!c) return () => {}
		let last = c.camera()
		return c.onDelta((delta) => {
			const camera = delta.camera
			if (camera.x === last.x && camera.y === last.y && camera.zoom === last.zoom) return
			last = camera
			listener()
		})
	}, [])
	// The locks over the elements the others hold on the current page (design D7).
	// The locks over the elements the others hold on the current page (design D7), placed by the
	// hold layer with the camera (change `online-pan-fluidity`, design D4).
	const holds = useMemo(
		() =>
			!presence
				? []
				: [...heldByOthers(presence.peers, presence.self, currentPage)].map(([id, peer]) => {
						const name = displayName(peer, (key: Key) => translate(language, key))
						return {
							id,
							name,
							label: translate(language, 'presence.selectedBy').replace('{name}', name),
							color: presenceColor(peer.color),
						}
					}),
		[presence, currentPage, language],
	)
	const boxOf = useCallback((id: string) => gateway.current?.boxOf(id) ?? null, [])
	const subscribeBoard = useCallback(
		(listener: () => void) => gateway.current?.onDelta(listener) ?? (() => {}),
		[],
	)
	// The pointer of the user over the board, sent in board coordinates (design D6).
	const sendPointer = (e: PointerEvent<SVGSVGElement>) => {
		// A finger has no hover: it sends no pointer (change `mobile-touch`, design D6).
		if (e.pointerType === 'touch') return
		const c = gateway.current
		const client = onlineClient.current
		if (!c || !client) return
		const rect = e.currentTarget.getBoundingClientRect()
		const camera = c.camera()
		client.cursor(
			c.currentPage(),
			(e.clientX - rect.left) / camera.zoom + camera.x,
			(e.clientY - rect.top) / camera.zoom + camera.y,
		)
	}
	const leavePointer = () => {
		const c = gateway.current
		if (c) onlineClient.current?.cursor(c.currentPage(), null)
	}
	function accountMenu(menuT: (key: Key) => string, avatar?: { initials: string; color: string }) {
		return account?.signedIn && account.name !== undefined ? (
			<AccountMenu
				t={menuT}
				avatar={avatar}
				name={account.name}
				onRename={renameAccount}
				onSignOut={() => void signOutAccount()}
				documentsAddress={documentsAddress()}
			/>
		) : null
	}

	return (
		<div
			ref={pageRef}
			data-testid="board-page"
			data-presenting={presenting ? '' : undefined}
			style={{ position: 'fixed', inset: 0, background: background }}
		>
			{/* The bar comes first, so that the keyboard path follows the reading order of the page:
			    the File group, the Display group, then the board and the palette (design D4). */}
			{device === 'phone' ? (
				<div ref={barRef} className="top-bar phone-bar" data-testid="phone-bar">
					<ViewOnlyNotice t={t} />
					<div className="phone-bar-account">
						{leadButton}
						{presenceList}
						{followStatus}
					</div>
				</div>
			) : (
				<Toolbar
					ref={barRef}
					t={t}
					onNew={() => void gateway.current?.newDocument()}
					onOpen={() => void gateway.current?.open()}
					onSave={() => void gateway.current?.save()}
					onSaveAs={() => void gateway.current?.save('saveAs')}
					onProperties={openProperties}
					onExport={openExport}
					canExport={exportable && !exportRefused}
					canSave={!exportRefused}
					exportButtonRef={exportButtonRef}
					propertiesButtonRef={propertiesButtonRef}
					onShare={canShare ? openShare : undefined}
					onTemplates={
						canShare && template === null
							? () => {
									setInsertRefusal(null)
									setTemplatesOpen((open) => !open)
								}
							: undefined
					}
					templatesButtonRef={templatesButtonRef}
					documentSettings={!exportRefused}
					shareButtonRef={shareButtonRef}
					alert={
						templateRefusal !== null
							? screenT('templates.saveRefused').replace(
									'{reason}',
									screenT(templateReason(templateRefusal)),
								)
							: insertRefusal !== null
								? t('alert.templateInsert').replace('{reason}', t(templateReason(insertRefusal)))
								: imageRefusals.length > 0
									? imageRefusals
											.map((r) => refusalLine(r.name, t(refusalKey(r.reason))))
											.join('\n')
									: alertCode === 'exportFailed' && alertName !== null
										? refusalLine(alertName, t('error.exportFailed'))
										: alertCode === 'clipboardRefused'
											? t('error.clipboardRefused').replace('{keys}', pasteKeys(platformNow()))
											: alertCode
												? t(`error.${alertCode}`)
												: null
					}
					alertLink={
						alertCode === 'windowBlocked'
							? {
									label: t(
										blockedWindow === 'blank'
											? 'error.windowBlockedNewLink'
											: 'error.windowBlockedLink',
									),
									onClick: () => gateway.current?.openBlocked(),
								}
							: undefined
					}
					nonOverlap={nonOverlap}
					onNonOverlap={(enabled) => gateway.current?.setNonOverlap(enabled)}
					memberNonOverlap={memberNonOverlap}
					onMemberNonOverlap={(enabled) => gateway.current?.setMemberNonOverlap(enabled)}
					scaleMembers={scaleMembers}
					onScaleMembers={(enabled) => gateway.current?.setScaleMembers(enabled)}
					shadows={shadows}
					onShadows={(enabled) => gateway.current?.setShadows(enabled)}
					grid={grid}
					onGrid={(enabled) => gateway.current?.setGrid(enabled)}
					snap={snap}
					onSnap={(enabled) => gateway.current?.setSnap(enabled)}
					guides={guides}
					onGuides={(enabled) => gateway.current?.setGuides(enabled)}
					onHelp={openHelp}
					helpButtonRef={helpButtonRef}
					presentationOpen={presentationOpen}
					presentation={tools.includes('presentation') && template === null}
					onPresentation={togglePresentation}
					presentationPanelId={PRESENTATION_PANEL_ID}
					presentationButtonRef={presentationButtonRef}
					onAgentSkill={host.installSkill ? openSkill : undefined}
					agentSkillButtonRef={agentSkillButtonRef}
					lead={leadButton}
					status={template === null ? followStatus : templateHeading}
					participants={template === null ? presenceList : accountMenu(t)}
					hiddenCommands={template === null ? undefined : TEMPLATE_HIDDEN_COMMANDS}
					agentBadge={
						agentLive && host.installSkill ? (
							<AgentBadge
								ref={agentBadgeRef}
								t={t}
								sessions={agentLive.sessions}
								onOpen={openSkillFromBadge}
							/>
						) : undefined
					}
				/>
			)}
			{/* The board has its own area, to the right of the palette column: the text editor and its
			    toolbar are placed in it, so that they follow the board and not the page. */}
			<div
				ref={areaRef}
				data-testid="board-area"
				style={{
					position: 'absolute',
					top: 0,
					right: 0,
					bottom: 0,
					// A presentation covers the whole window (change `presentation-mode`, design D4).
					left: presenting || !desktop ? 0 : PALETTE_COLUMN,
				}}
			>
				{/* The page control comes first in the area, so that the keyboard path goes from the
				    Display group to it (change `pages-ui`, design D1). */}
				{template === null && (
					<PageControl
						t={t}
						pages={pages}
						currentPage={currentPage}
						onSwitch={(id) => gateway.current?.switchPage(id)}
						onCreate={() => gateway.current?.createPage()}
						onRename={(id, name) => gateway.current?.renamePage(id, name)}
						onDuplicate={(id, name) => gateway.current?.duplicatePage(id, name)}
						onDelete={(id) => gateway.current?.deletePage(id)}
						holdsShapes={(id) => gateway.current?.pageHoldsShapes(id) ?? false}
						onReorder={(id, index) => gateway.current?.reorderPage(id, index)}
						documentColors={paletteColors}
						onBackground={(id, choice) => gateway.current?.setPageBackground(id, choice)}
						onPageTools={(id, column, family, shown) =>
							gateway.current?.setPageTools(id, column, family, shown)
						}
						pageOps={pageOps}
						onExportTemplate={canShare ? (id) => void exportTemplate(id) : undefined}
					/>
				)}
				<svg
					ref={svgRef}
					data-testid="board"
					data-board=""
					role="application"
					aria-label={t('board.label')}
					style={{
						display: 'block',
						width: '100%',
						height: '100%',
						// No board behind the screens of a refused owner join (change `owner-auth`).
						visibility:
							online === 'sign-in-required' ||
							online === 'not-owner' ||
							online === 'in-trash' ||
							(online !== null && isLinkRefusal(online)) ||
							templateMissing ||
							nameRequest
								? 'hidden'
								: undefined,
						background: background,
						touchAction: 'none',
						// Over the drawing area the mode replaces the system cursor with its dot.
						cursor: laser ? 'none' : undefined,
					}}
					onPointerMove={sendPointer}
					onPointerLeave={leavePointer}
				/>
				{pathHandles && desktop && (
					// The reminder of the path shortcuts (change `edit-bezier-connectors`, design D8):
					// outside the scene, so never exported, and never in the way of the pointer.
					<div data-testid="path-hint" style={PATH_HINT}>
						{pathHint(t, platformNow())}
					</div>
				)}
				{presence && (
					<CursorLayer
						owners={pointerOwners}
						page={currentPage}
						positions={pointerPositions}
						subscribePositions={subscribePointers}
						camera={boardCamera}
						subscribeCamera={subscribeCamera}
					/>
				)}
				{presence && (
					<HoldLayer
						holds={holds}
						boxOf={boxOf}
						camera={boardCamera}
						subscribeBoard={subscribeBoard}
					/>
				)}
				{laser && (
					<LaserLayer
						t={t}
						area={areaRef}
						onLeave={leaveLaser}
						onPointer={registerLaserPointer}
						hand={laserHand}
					/>
				)}
				{desktop && (
					<>
						{session && (
							<TextToolbar
								session={session}
								documentColors={paletteColors}
								t={t}
								onFont={(font) => gateway.current?.setFont(font)}
								onTextColor={(color, slot) => gateway.current?.setTextColor(color, slot)}
								onVerticalAlign={(value) => gateway.current?.setVerticalAlign(value)}
								onTextSize={(gesture) => gateway.current?.setTextSize(gesture)}
							/>
						)}
						{styleBars && textToolbar && (
							<PostItToolbar
								key={textToolbar.id}
								session={textToolbar}
								documentColors={paletteColors}
								t={t}
								onFill={(fill) => gateway.current?.setFill(fill)}
								onFont={(font) => gateway.current?.setFont(font)}
								onTextColor={(color, slot) => gateway.current?.setTextColor(color, slot)}
								onTextSize={(gesture) => gateway.current?.setTextSize(gesture)}
								onLock={() => gateway.current?.setLocked(true)}
							/>
						)}
						{styleBars && avatar && (
							<AvatarToolbar
								key={avatar.id}
								session={avatar}
								language={language}
								documentColors={paletteColors}
								t={t}
								onFace={(face) => gateway.current?.setAvatarFace(face)}
								onRole={(lead) => gateway.current?.setAvatarLead(lead)}
								onName={() => gateway.current?.editSelection()}
								onDelete={() => gateway.current?.deleteSelection()}
								onFont={(font) => gateway.current?.setFont(font)}
								onTextColor={(color, slot) => gateway.current?.setTextColor(color, slot)}
								onTextSize={(gesture) => gateway.current?.setTextSize(gesture)}
								onResetTextBox={() => gateway.current?.resetTextBox()}
								onLock={() => gateway.current?.setLocked(true)}
							/>
						)}
						{styleBars && frameBar && (
							<FrameToolbar
								key={frameBar.id}
								session={frameBar}
								t={t}
								onExport={(id) => openExport(id)}
								onLock={() => gateway.current?.setLocked(true)}
							/>
						)}
						{styleBars && connectorStyle && (
							// After the composition palette, so that the bar is placed once that palette is.
							<ConnectorStyleToolbar
								key={connectorStyle.ids.join(',')}
								session={connectorStyle}
								documentColors={paletteColors}
								t={t}
								onStroke={(value, slot) =>
									gateway.current?.setConnectorStyle({ field: 'stroke', value }, slot)
								}
								onDash={(value) => gateway.current?.setConnectorStyle({ field: 'dash', value })}
								onHead={(end, value) =>
									gateway.current?.setConnectorStyle({
										field: end === 'start' ? 'startHead' : 'endHead',
										value,
									})
								}
								onRoute={(value) => gateway.current?.setConnectorStyle({ field: 'route', value })}
								onResetPath={() => gateway.current?.resetPath()}
								onLock={() => gateway.current?.setLocked(true)}
							/>
						)}
						{styleBars && base && (
							<BaseToolbar
								key={base.id}
								session={base}
								definitions={definitions}
								documentColors={paletteColors}
								t={t}
								onKind={(kind) => gateway.current?.setBaseKind(kind)}
								onFill={(fill) => gateway.current?.setFill(fill)}
								onIconFill={(fill, slot) => gateway.current?.setIconFill(fill, slot)}
								onFont={(font) => gateway.current?.setFont(font)}
								onTextColor={(color, slot) => gateway.current?.setTextColor(color, slot)}
								onTextSize={(gesture) => gateway.current?.setTextSize(gesture)}
								onMarker={() =>
									base.markerCommand === 'enlarge'
										? gateway.current?.enlargeBase()
										: gateway.current?.reduceToMarker()
								}
								onResetTextBox={() => gateway.current?.resetTextBox()}
								onLock={() => gateway.current?.setLocked(true)}
							/>
						)}
						{styleBars && starToolbar && (
							<StarToolbar
								key={starToolbar.id}
								session={starToolbar}
								definitions={definitions}
								t={t}
								onKind={(kind) => gateway.current?.setStarKind(kind)}
								onLock={() => gateway.current?.setLocked(true)}
							/>
						)}
						{styleBars && teamToolbar && (
							<TeamToolbar
								key={teamToolbar.id}
								session={teamToolbar}
								definitions={definitions}
								t={t}
								onKind={(kind) => gateway.current?.setTeamKind(kind)}
								onLock={() => gateway.current?.setLocked(true)}
							/>
						)}
						{styleBars && badgeToolbar && (
							<BadgeToolbar
								key={badgeToolbar.id}
								session={badgeToolbar}
								t={t}
								onNumber={(id, number) => gateway.current?.setBadgeNumber(id, number)}
								onLock={() => gateway.current?.setLocked(true)}
							/>
						)}
						{styleBars && shapeToolbar && (
							<ShapeToolbar
								key={shapeToolbar.id}
								session={shapeToolbar}
								definitions={definitions}
								documentColors={paletteColors}
								t={t}
								onKind={(kind) => gateway.current?.setTurfKind(kind)}
								onIconFill={(fill, slot) => gateway.current?.setIconFill(fill, slot)}
								onFont={(font) => gateway.current?.setFont(font)}
								onTextColor={(color, slot) => gateway.current?.setTextColor(color, slot)}
								onTextSize={(gesture) => gateway.current?.setTextSize(gesture)}
								onResetTextBox={() => gateway.current?.resetTextBox()}
								onLock={() => gateway.current?.setLocked(true)}
							/>
						)}
						{composition && (
							<CompositionPalette
								session={composition}
								t={t}
								onCommand={(command) => gateway.current?.compose(command)}
								onGroup={() => gateway.current?.groupSelection()}
								onUngroup={() => gateway.current?.ungroupSelection()}
								onTextSize={(gesture) => gateway.current?.setTextSize(gesture)}
							/>
						)}
						{styleBars && shapeStyle && (
							// After the composition palette, so that the bar is placed once that palette is.
							<ShapeStyleToolbar
								key={shapeStyle.ids.join(',')}
								session={shapeStyle}
								documentColors={paletteColors}
								t={t}
								onStroke={(value, slot) =>
									gateway.current?.setShapeStyle({ field: 'stroke', value }, false, slot)
								}
								onFill={(value, slot) =>
									gateway.current?.setShapeStyle({ field: 'fill', value }, false, slot)
								}
								onNoFill={(value) => gateway.current?.setShapeStyle({ field: 'noFill', value })}
								onWidth={(value) => gateway.current?.setShapeStyle({ field: 'width', value })}
								onDash={(value) => gateway.current?.setShapeStyle({ field: 'dash', value })}
								onRadius={(value, preview) =>
									gateway.current?.setShapeStyle({ field: 'radius', value }, preview)
								}
								onResetTextBox={() => gateway.current?.resetTextBox()}
								onLock={() => gateway.current?.setLocked(true)}
							/>
						)}
						{lockBar && lockBarShown && (
							// After the composition palette, so that the bar is placed once that palette is.
							<LockBar
								session={lockBar}
								t={t}
								onLock={() => gateway.current?.setLocked(!lockBar.locked)}
							/>
						)}
					</>
				)}
				{device !== 'phone' && (
					<ZoomControls
						zoom={zoom}
						t={t}
						onZoomTo={(level) => gateway.current?.zoomTo(level)}
						onStep={(direction) => gateway.current?.zoomStep(direction)}
						onFit={() => gateway.current?.fitContent()}
						laser={laser}
						onLaser={setLaserMode}
						handTool={handTool}
						onHandTool={(on) => gateway.current?.setHandTool(on)}
						navigation={navigation}
						onNavigation={chooseNavigation}
					/>
				)}
				{device === 'tablet' && !reader && (
					<TouchToolbar
						t={t}
						canUndo={history.undo > 0}
						canRedo={history.redo > 0}
						onUndo={() => gateway.current?.undo()}
						onRedo={() => gateway.current?.redo()}
						postIt={tool === 'postIt'}
						postItShown={tools.includes('common')}
						onPostIt={() => gateway.current?.setTool(tool === 'postIt' ? null : 'postIt')}
						canEditText={textSelected}
						onEditText={() => gateway.current?.editSelection()}
					/>
				)}
			</div>
			{desktop && (
				<Palette
					t={t}
					definitions={definitions}
					stages={stages}
					tool={tool}
					offered={template === null ? tools : tools.filter((family) => family !== 'presentation')}
					reader={onlineRole === 'reader'}
					onTool={(kind) => gateway.current?.setTool(kind)}
					onLegend={() => gateway.current?.showLegend()}
					onCards={toggleCards}
					onImportImage={() => void gateway.current?.importImages()}
					cardsButtonRef={cardsButtonRef}
					drag={tileDrag}
				/>
			)}
			<PresentationPanel
				id={PRESENTATION_PANEL_ID}
				open={presentationOpen}
				t={t}
				slides={slides}
				onGo={goToSlide}
				onReorder={reorderSlide}
				onRenameSlide={renameSlide}
				transition={transition}
				onTransition={chooseTransition}
				onPresent={presentFirst}
				onClose={closePresentation}
			/>
			<CardsDialog
				open={cardsOpen}
				t={t}
				language={language}
				onClose={closeCards}
				onAddCard={(deck, card) => gateway.current?.addCard(deck, card) ?? Promise.resolve(false)}
				onAddDeck={(deck) => gateway.current?.addDeck(deck) ?? Promise.resolve(false)}
			/>
			{/* Mounted only while open: a closed dialog leaves nothing in the page. */}
			{host.installSkill && skillOpen && (
				<AgentSkillDialog
					open={skillOpen}
					t={t}
					onInstall={(destination) => host.installSkill?.(destination) ?? Promise.resolve(null)}
					onClose={closeSkill}
					live={liveSection}
					liveFirst={skillFromBadge.current}
				/>
			)}
			{canShare && templatesOpen && (
				<TemplatesMenu
					t={t}
					anchor={templatesButtonRef.current}
					load={loadTemplates}
					onClose={closeTemplates}
					onChoose={(source, id) => void insertTemplate(source, id)}
				/>
			)}
			{canShare && (
				<ShareDialog
					open={shareOpen}
					t={t}
					pages={pages}
					currentPage={currentPage}
					read={readShared}
					set={setShared}
					regenerate={regenerateShared}
					copy={copyText}
					address={(kind, token) =>
						`${window.location.origin}/?board=${encodeURIComponent(boardName(window.location.search))}&${kind}=${token}`
					}
					readOwners={readBoardOwners}
					addOwner={addBoardOwner}
					removeOwner={removeBoardOwner}
					onClose={closeShare}
				/>
			)}
			<HelpDialog
				open={helpOpen}
				t={t}
				onClose={closeHelp}
				onOpenLink={(url) => host.openExternal(url)}
			/>
			{frameName && (
				<FrameNameField
					key={frameName.id}
					session={frameName}
					label={t('frame.nameField')}
					onDone={(value) => gateway.current?.finishFrameName(frameName.id, value)}
					register={registerFrameName}
				/>
			)}
			{exportInfo && (
				<ExportDialog
					open={exportOpen}
					t={t}
					initial={exportInfo.initial}
					box={exportInfo.box}
					info={exportInfo}
					onConfirm={(choices, started, allPages, scope) =>
						gateway.current?.exportFile(choices, started, allPages, scope) ??
						Promise.resolve('failed')
					}
					onClose={closeExport}
				/>
			)}
			{contextMenu && (
				<ContextMenu
					entries={
						contextMenu.target === 'board'
							? boardMenu(t, {
									platform: platformNow(),
									readOnly: contextMenu.readOnly,
									pasteKnownEmpty: contextMenu.pasteKnownEmpty,
								})
							: selectionMenu(t, {
									commands: contextMenu.commands,
									lockState,
									platform: platformNow(),
									readOnly: contextMenu.readOnly,
									pasteKnownEmpty: contextMenu.pasteKnownEmpty,
								})
					}
					at={contextMenu.at}
					onChoose={chooseStackCommand}
					onClose={closeContextMenu}
				/>
			)}
			<p className="board-notice" role="status" aria-live="polite" data-testid="board-notice">
				{notice}
			</p>
			{online === 'reconnecting' && <ReconnectBanner t={t} />}
			{online === 'sign-in-required' && (
				<SignInScreen
					t={screenT}
					providers={account?.providers ?? ['google', 'microsoft']}
					startOf={(provider) => startAddress(provider, window.location)}
					logo={logo}
					message={
						signInMarker === 'refused'
							? 'auth.refused'
							: signInMarker === 'failed'
								? 'auth.failed'
								: undefined
					}
				/>
			)}
			{online !== null && isLinkRefusal(online) && <LinkScreen t={screenT} logo={logo} />}
			{nameRequest && (
				<NameScreen
					t={screenT}
					initial={rememberedName(browserStorage())}
					onJoin={nameRequest}
					logo={logo}
				/>
			)}
			{online === 'in-trash' && <TrashScreen t={screenT} logo={logo} />}
			{templateMissing && (
				<TemplateScreen t={screenT} documentsAddress={documentsAddress()} logo={logo} />
			)}
			{online === 'not-owner' && (
				<OwnerScreen t={screenT} logo={logo}>
					<div className="owner-screen-account">{accountMenu(screenT)}</div>
				</OwnerScreen>
			)}
			{presenting && presentation.current && (
				<PresentationView
					mode={presentation.current}
					index={slidePosition.index}
					total={slidePosition.total}
					name={slidePosition.name}
					highlighter={slidePosition.highlighter}
					t={t}
				/>
			)}
			{textCodec && (
				<PropertiesDialog
					open={propertiesOpen}
					values={properties}
					textCodec={textCodec}
					language={language}
					frameRatio={frameRatio}
					documentColors={documentColors}
					textSizes={textSizes}
					textSizeReferences={textSizeReferences}
					t={t}
					onApply={applyProperties}
					onClose={closeProperties}
				/>
			)}
		</div>
	)
}

/**
 * The name of the online board of the page address: `board`, or the last segment of a WebSocket
 * address given there (change `guest-links`).
 */
function boardName(search: string): string {
	const board = new URLSearchParams(search).get('board') ?? ''
	if (!/^wss?:\/\//.test(board)) return board
	const last = board.split('?')[0]?.split('/').filter(Boolean).at(-1) ?? ''
	return decodeURIComponent(last)
}

/** Puts `text` on the clipboard of the browser: true when it did (change `guest-links`). */
function copyText(text: string): Promise<boolean> {
	return navigator.clipboard.writeText(text).then(
		() => true,
		() => false,
	)
}

/** The storage of the browser, or `null` where it is blocked (change `guest-links`). */
function browserStorage(): Storage | null {
	try {
		return window.localStorage
	} catch {
		return null
	}
}

/** The placeholder of each row of the Text sizes section: the size of its family with none. */
function referencesOf(definitions: readonly ShapeDef[]): Record<TextFamily, number> {
	return Object.fromEntries(
		TEXT_FAMILIES.map((family) => [family, familyReferenceSize(family, definitions)]),
	) as Record<TextFamily, number>
}
