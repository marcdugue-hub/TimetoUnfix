import { type CSSProperties, useEffect, useRef, useState } from 'react'
import { type Key, LANGUAGES, type Language } from '../i18n'
import { IconButton, UiIcon } from './IconButton'

export interface ToolbarProps {
	language: Language
	t: (key: Key) => string
	onNew: () => void
	onOpen: () => void
	onSave: () => void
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
}

const BAR: CSSProperties = {
	display: 'flex',
	alignItems: 'center',
	gap: 4,
	padding: 6,
	background: '#fff',
	border: '1px solid #d0d0d0',
	borderRadius: 6,
}

/**
 * The toolbar and the alert of a refused file share one row at the top left: the alert follows the
 * toolbar, so that it stays beside it whatever the number of its buttons.
 */
const TOP_LEFT: CSSProperties = {
	position: 'absolute',
	top: 12,
	left: 12,
	display: 'flex',
	alignItems: 'flex-start',
	gap: 8,
}

const ALERT: CSSProperties = {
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
 * The toolbar: icon buttons for the file commands, the three switches and the language control. It
 * shows no word; every button has an accessible name and a tooltip. The shapes are in the palette.
 */
export function Toolbar({
	language,
	t,
	onNew,
	onOpen,
	onSave,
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
}: ToolbarProps) {
	return (
		<div style={TOP_LEFT}>
			<div role="toolbar" aria-label={t('toolbar.commands')} data-testid="toolbar" style={BAR}>
				<IconButton label={t('toolbar.new')} testId="new-button" onClick={onNew}>
					<UiIcon name="ui-new" />
				</IconButton>
				<IconButton label={t('toolbar.open')} testId="open-button" onClick={onOpen}>
					<UiIcon name="ui-open" />
				</IconButton>
				<IconButton label={t('toolbar.save')} testId="save-button" onClick={onSave}>
					<UiIcon name="ui-save" />
				</IconButton>
				<span style={SEPARATOR} />
				<IconButton
					label={t('toolbar.nonOverlap')}
					testId="non-overlap-switch"
					checked={nonOverlap}
					onClick={() => onNonOverlap(!nonOverlap)}
				>
					<UiIcon name={nonOverlap ? 'ui-base-rule-on' : 'ui-base-rule-off'} />
				</IconButton>
				<IconButton
					label={t('toolbar.memberNonOverlap')}
					testId="member-resize-switch"
					checked={memberNonOverlap}
					onClick={() => onMemberNonOverlap(!memberNonOverlap)}
				>
					<UiIcon name={memberNonOverlap ? 'ui-member-rule-on' : 'ui-member-rule-off'} />
				</IconButton>
				<IconButton
					label={t('toolbar.scaleMembers')}
					testId="scale-members-switch"
					checked={scaleMembers}
					onClick={() => onScaleMembers(!scaleMembers)}
				>
					<UiIcon name={scaleMembers ? 'ui-scale-members-on' : 'ui-scale-members-off'} />
				</IconButton>
				<IconButton
					label={t('toolbar.shadows')}
					testId="shadows-switch"
					checked={shadows}
					onClick={() => onShadows(!shadows)}
				>
					<UiIcon name={shadows ? 'ui-shadows-on' : 'ui-shadows-off'} />
				</IconButton>
				<IconButton
					label={t('toolbar.grid')}
					testId="grid-toggle"
					checked={grid}
					onClick={() => onGrid(!grid)}
				>
					<UiIcon name={grid ? 'ui-grid-on' : 'ui-grid-off'} />
				</IconButton>
				<IconButton
					label={t('toolbar.snap')}
					testId="snap-toggle"
					checked={snap}
					onClick={() => onSnap(!snap)}
				>
					<UiIcon name={snap ? 'ui-snap-on' : 'ui-snap-off'} />
				</IconButton>
				<IconButton
					label={t('toolbar.guides')}
					testId="guides-toggle"
					checked={guides}
					onClick={() => onGuides(!guides)}
				>
					<UiIcon name={guides ? 'ui-guides-on' : 'ui-guides-off'} />
				</IconButton>
				<span style={SEPARATOR} />
				<LanguageControl language={language} t={t} onLanguage={onLanguage} />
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
	)
}
