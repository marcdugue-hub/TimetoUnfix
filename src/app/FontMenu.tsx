import { type CSSProperties, useEffect, useRef, useState } from 'react'
import type { Key } from '../i18n'
import { IconButton, UiIcon } from './IconButton'
import { FONTS, SYSTEM_STACK } from './text/fonts'

interface Props {
	/** The font key of the shape, or `undefined` for the system font. */
	value: string | undefined
	/** The accessible name and the tooltip of the trigger. */
	label: string
	/** The accessible name of the list. */
	listLabel: string
	t: (key: Key) => string
	/** True when the list opens above the trigger (the toolbar is over the shape), false below. */
	above: boolean
	/** The height available for the list on its side, in screen pixels; it scrolls past it. */
	maxHeight: number
	/** Told each time the list opens or closes, so that the bar is measured again. */
	onOpenChange?: (open: boolean) => void
	/** Called with the chosen key, or `undefined` for the system font. */
	onChoose: (key: string | undefined) => void
}

const COLUMN: CSSProperties = {
	display: 'flex',
	flexDirection: 'column',
	gap: 4,
	alignItems: 'flex-start',
}

const LIST: CSSProperties = {
	display: 'flex',
	flexDirection: 'column',
	gap: 2,
	minWidth: 120,
	overflowY: 'auto',
}

const ENTRY: CSSProperties = {
	display: 'block',
	width: '100%',
	padding: '4px 8px',
	border: '1px solid transparent',
	borderRadius: 4,
	background: 'transparent',
	cursor: 'pointer',
	textAlign: 'left',
	fontSize: 16,
	color: '#1f1f1f',
}

const GROUP: CSSProperties = { margin: 0, padding: 0, border: 0, minWidth: 0 }

/**
 * The reusable font sub-menu (spec `text-style`, design D6): one icon button that opens a popover
 * list of the system font and the four bundled fonts, each entry drawn in its own font. It opens on
 * the side the toolbar has room for, closes on a press outside, on Escape (and nothing else) and on
 * a choice, and it decides no rule: it sends the chosen key to its caller, which sends one command
 * to the core and the core makes the one history entry.
 */
export function FontMenu({
	value,
	label,
	listLabel,
	t,
	above,
	maxHeight,
	onOpenChange,
	onChoose,
}: Props) {
	const ref = useRef<HTMLDivElement>(null)
	const [open, setOpen] = useState(false)

	// A press outside closes the list and acts as it would have with no list. Escape closes the
	// list and nothing else: it is taken before it reaches the board.
	useEffect(() => {
		if (!open) return
		const outside = (e: PointerEvent) => {
			if (!(e.target instanceof Element) || ref.current?.contains(e.target)) return
			// The commands of the page (the language among them) leave the list open.
			if (e.target.closest('[data-text-ui]')) return
			setOpen(false)
		}
		const onKey = (e: KeyboardEvent) => {
			if (e.key !== 'Escape') return
			e.preventDefault()
			e.stopPropagation()
			setOpen(false)
		}
		document.addEventListener('pointerdown', outside, true)
		window.addEventListener('keydown', onKey, true)
		return () => {
			document.removeEventListener('pointerdown', outside, true)
			window.removeEventListener('keydown', onKey, true)
		}
	}, [open])

	useEffect(() => onOpenChange?.(open), [open, onOpenChange])

	const keepFocus = (e: { preventDefault(): void }) => e.preventDefault()

	/** One entry of the list: its key (none for the system font), its name and its stack. */
	const entry = (key: string | undefined, name: string, stack: string) => (
		<button
			key={key ?? 'system'}
			type="button"
			data-testid={key === undefined ? 'font-system' : `font-${key}`}
			aria-label={name}
			aria-pressed={value === key}
			title={name}
			onMouseDown={keepFocus}
			onClick={() => {
				setOpen(false)
				onChoose(key)
			}}
			style={{
				...ENTRY,
				fontFamily: stack,
				background: value === key ? '#dbe8fb' : 'transparent',
				borderColor: value === key ? '#2f80ed' : 'transparent',
			}}
		>
			{name}
		</button>
	)

	return (
		<div ref={ref} style={{ ...COLUMN, flexDirection: above ? 'column-reverse' : 'column' }}>
			<IconButton
				label={label}
				testId="text-font"
				aria-haspopup="true"
				aria-expanded={open}
				data-font={value ?? ''}
				onMouseDown={keepFocus}
				onClick={() => setOpen(!open)}
			>
				<UiIcon name="ui-text-font" />
			</IconButton>
			{open && (
				<fieldset aria-label={listLabel} style={GROUP}>
					<div data-testid="font-menu" style={{ ...LIST, maxHeight }}>
						{entry(undefined, t('font.system'), SYSTEM_STACK)}
						{FONTS.map((font) => entry(font.key, t(font.nameKey), font.stack))}
					</div>
				</fieldset>
			)}
		</div>
	)
}
