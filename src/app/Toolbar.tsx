import { type CSSProperties, Fragment, useEffect, useRef, useState } from 'react'
import { type Key, LANGUAGES, type Language } from '../i18n'
import { IconButton, UiIcon } from './IconButton'
import { DISPLAY_COMMANDS, FILE_COMMANDS } from './topBar'

export interface ToolbarProps {
	language: Language
	t: (key: Key) => string
	onNew: () => void
	onOpen: () => void
	onSave: () => void
	onSaveAs: () => void
	/** Opens the Properties dialog of the document (spec `document-properties`). */
	onProperties: () => void
	/** Opens the chooser of the Import image command (spec `image-import`). */
	onImportImage: () => void
	/** Opens the Export dialog (spec `export`). */
	onExport: () => void
	/** The document holds a shape: the Export command is disabled without one. */
	canExport: boolean
	/** The Export button, which the page focuses again when the dialog closes. */
	exportButtonRef?: React.Ref<HTMLButtonElement>
	/** The Properties button, which the page focuses again when the dialog closes. */
	propertiesButtonRef?: React.Ref<HTMLButtonElement>
	/** The message of a refused file or of a blocked window, if one is to be shown. */
	alert: string | null
	/** A link inside the alert (the blocked window), if it has one. */
	alertLink?: { label: string; onClick: () => void }
	nonOverlap: boolean
	onNonOverlap: (enabled: boolean) => void
	memberNonOverlap: boolean
	onMemberNonOverlap: (enabled: boolean) => void
	scaleMembers: boolean
	onScaleMembers: (enabled: boolean) => void
	shadows: boolean
	onShadows: (enabled: boolean) => void
	grid: boolean
	onGrid: (enabled: boolean) => void
	snap: boolean
	onSnap: (enabled: boolean) => void
	guides: boolean
	onGuides: (enabled: boolean) => void
	onLanguage: (language: Language) => void
	/** Opens the Help dialog (change `help-dialog`). */
	onHelp: () => void
	/** The Help button, which the page focuses again when the dialog closes. */
	helpButtonRef?: React.Ref<HTMLButtonElement>
	/** The container of the two groups, measured by the page to place the palette under it. */
	ref?: React.Ref<HTMLDivElement>
}

/** The look of one group of the bar: icon buttons in a white, rounded, thin-bordered row. */
const BAR: CSSProperties = {
	display: 'flex',
	alignItems: 'center',
	gap: 4,
	padding: 6,
	background: '#fff',
	border: '1px solid #d0d0d0',
	borderRadius: 6,
}

const ALERT: CSSProperties = {
	// One line for each file a refused import names.
	whiteSpace: 'pre-line',
	padding: '8px 12px',
	background: '#fdecea',
	color: '#611a15',
	border: '1px solid #f5c6c2',
	borderRadius: 6,
}

const LINK: CSSProperties = {
	background: 'none',
	border: 'none',
	padding: 0,
	font: 'inherit',
	color: '#0b57d0',
	textDecoration: 'underline',
	cursor: 'pointer',
}

const SEPARATOR: CSSProperties = { width: 1, height: 22, background: '#d0d0d0', margin: '0 4px' }

/**
 * The language control: an icon button that opens a menu of the languages, each named in its own
 * language. Choosing one takes effect at once and closes the menu; Escape or a press outside
 * closes it without a change. Its parts keep `data-text-ui`, so that using it does not leave an
 * open text (spec `i18n`).
 */
function LanguageControl({
	language,
	t,
	onLanguage,
}: Pick<ToolbarProps, 'language' | 't' | 'onLanguage'>) {
	const [open, setOpen] = useState(false)
	const root = useRef<HTMLDivElement>(null)
	const button = useRef<HTMLButtonElement>(null)

	// Moves the focus into the menu when it opens, so that the keyboard works in it.
	useEffect(() => {
		if (open) root.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus()
	}, [open])

	// A press outside closes the menu.
	useEffect(() => {
		if (!open) return
		const outside = (e: PointerEvent) => {
			if (e.target instanceof Node && !root.current?.contains(e.target)) setOpen(false)
		}
		document.addEventListener('pointerdown', outside, true)
		return () => document.removeEventListener('pointerdown', outside, true)
	}, [open])

	const close = () => {
		setOpen(false)
		button.current?.focus()
	}

	// The keys of the open menu: Escape closes it and nothing else (it does not reach the board),
	// and the arrows move between the languages.
	useEffect(() => {
		const element = root.current
		if (!open || !element) return
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				e.preventDefault()
				e.stopPropagation()
				setOpen(false)
				button.current?.focus()
			} else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
				e.preventDefault()
				const items = [...element.querySelectorAll<HTMLElement>('[role="menuitemradio"]')]
				const at = items.indexOf(document.activeElement as HTMLElement)
				const step = e.key === 'ArrowDown' ? 1 : -1
				items[(at + step + items.length) % items.length]?.focus()
			}
		}
		element.addEventListener('keydown', onKey)
		return () => element.removeEventListener('keydown', onKey)
	}, [open])

	return (
		<div ref={root} style={{ position: 'relative' }} data-text-ui="">
			<IconButton
				ref={button}
				label={t('toolbar.language')}
				testId="language-button"
				aria-haspopup="menu"
				aria-expanded={open}
				data-text-ui=""
				onClick={() => setOpen(!open)}
			>
				<UiIcon name="ui-language" />
			</IconButton>
			{open && (
				<div role="menu" className="menu" data-testid="language-menu" data-text-ui="">
					{LANGUAGES.map((l) => (
						<button
							key={l.code}
							type="button"
							role="menuitemradio"
							aria-checked={l.code === language}
							className="menu-item"
							data-testid={`language-option-${l.code}`}
							data-text-ui=""
							onClick={() => {
								onLanguage(l.code)
								close()
							}}
						>
							{l.name}
						</button>
					))}
				</div>
			)}
		</div>
	)
}

/**
 * The two groups of the top bar, each built from one ordered list of commands (change
 * `top-bar-split`, spec `icon-toolbar`, design D1 and D3): the File group at the top left, the
 * Display group at the top right. It shows no word; every button has an accessible name and a
 * tooltip. The shapes are in the palette. The container wraps the Display group under the File
 * group when one row cannot hold them, and the page measures it to place the palette below it.
 */
export function Toolbar({
	language,
	t,
	onNew,
	onOpen,
	onSave,
	onSaveAs,
	onProperties,
	onImportImage,
	onExport,
	canExport,
	exportButtonRef,
	propertiesButtonRef,
	alert,
	alertLink,
	nonOverlap,
	onNonOverlap,
	memberNonOverlap,
	onMemberNonOverlap,
	scaleMembers,
	onScaleMembers,
	shadows,
	onShadows,
	grid,
	onGrid,
	snap,
	onSnap,
	guides,
	onGuides,
	onLanguage,
	onHelp,
	helpButtonRef,
	ref,
}: ToolbarProps) {
	// What a command of the File group does, by its test id: a later command adds its entry here.
	const fileActions: Record<string, () => void> = {
		'new-button': onNew,
		'open-button': onOpen,
		'save-button': onSave,
		'save-as-button': onSaveAs,
		'properties-button': onProperties,
		'import-image-button': onImportImage,
		'export-button': onExport,
	}
	// The state and the setter of every switch of the Display group, by its test id.
	const switches: Record<string, { on: boolean; set: (enabled: boolean) => void }> = {
		'non-overlap-switch': { on: nonOverlap, set: onNonOverlap },
		'member-resize-switch': { on: memberNonOverlap, set: onMemberNonOverlap },
		'scale-members-switch': { on: scaleMembers, set: onScaleMembers },
		'shadows-switch': { on: shadows, set: onShadows },
		'grid-toggle': { on: grid, set: onGrid },
		'snap-toggle': { on: snap, set: onSnap },
		'guides-toggle': { on: guides, set: onGuides },
	}

	return (
		<div ref={ref} className="top-bar" data-testid="toolbar">
			<div className="top-bar-left">
				<div
					role="toolbar"
					aria-label={t('toolbar.fileGroup')}
					data-testid="file-group"
					style={BAR}
				>
					{FILE_COMMANDS.map((command) => (
						<IconButton
							key={command.id}
							ref={
								command.id === 'properties-button'
									? propertiesButtonRef
									: command.id === 'export-button'
										? exportButtonRef
										: undefined
							}
							label={t(command.label)}
							// An empty document has nothing to export: the button stays in its place and in
							// the keyboard path (aria-disabled), and its tooltip says why (spec `export`).
							hint={
								command.id === 'export-button' && !canExport ? t('toolbar.exportEmpty') : undefined
							}
							aria-disabled={command.id === 'export-button' && !canExport ? true : undefined}
							testId={command.id}
							onClick={
								command.id === 'export-button' && !canExport ? undefined : fileActions[command.id]
							}
						>
							<UiIcon name={command.icon} />
						</IconButton>
					))}
				</div>
				{alert && (
					<div role="alert" data-testid="file-alert" style={ALERT}>
						{alert}
						{alertLink && (
							<>
								{' '}
								<button
									type="button"
									data-testid="file-alert-link"
									style={LINK}
									onClick={alertLink.onClick}
								>
									{alertLink.label}
								</button>
							</>
						)}
					</div>
				)}
			</div>
			<div
				role="toolbar"
				aria-label={t('toolbar.displayGroup')}
				data-testid="display-group"
				style={BAR}
			>
				{DISPLAY_COMMANDS.map((command, index) => {
					const previous = DISPLAY_COMMANDS[index - 1]
					const state = command.kind === 'switch' ? switches[command.id] : undefined
					return (
						<Fragment key={command.id}>
							{/* A visible separation between the language control and the seven switches. */}
							{previous?.kind === 'language' && <span style={SEPARATOR} />}
							{command.kind === 'language' ? (
								<LanguageControl language={language} t={t} onLanguage={onLanguage} />
							) : command.kind === 'button' ? (
								<IconButton
									ref={command.id === 'help-button' ? helpButtonRef : undefined}
									label={t(command.label)}
									testId={command.id}
									onClick={onHelp}
								>
									<UiIcon name={command.icon} />
								</IconButton>
							) : (
								<IconButton
									label={t(command.label)}
									testId={command.id}
									checked={state?.on ?? false}
									onClick={() => state?.set(!state.on)}
								>
									<UiIcon name={state?.on ? command.iconOn : command.iconOff} />
								</IconButton>
							)}
						</Fragment>
					)
				})}
			</div>
		</div>
	)
}
