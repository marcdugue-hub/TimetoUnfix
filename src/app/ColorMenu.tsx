import { type CSSProperties, useEffect, useRef, useState } from 'react'
import type { Key } from '../i18n'
import { type ColorSwatch, ICON_COLORS, WHITE } from './colors'
import { IconButton } from './IconButton'

/** An extra swatch that the sub-menu offers before the palette, for a value that is not a colour. */
export interface AutomaticSwatch {
	label: string
	/** True when the shape holds no colour at all, so that the automatic value is the current one. */
	current: boolean
	/** The colour the automatic value draws (the colour of the kind); white when not told. */
	color?: string
	onChoose: () => void
}

interface Props {
	/** The colours offered, in the order of the grid: the disc colours of `shape-toolbar`. */
	swatches?: readonly ColorSwatch[]
	/** The current colour, or `undefined` for the default. */
	value: string | undefined
	/** The colour shown when no value is held: white for a disc, the colour of the kind for a text. */
	defaultColor?: string
	/** The `data-testid` of the trigger: `shape-icon-color`, or `text-color` for a text colour. */
	testId?: string
	/** The accessible name and the tooltip of the trigger. */
	label: string
	/** The accessible name of the grid. */
	gridLabel: string
	t: (key: Key) => string
	/** True when the grid opens above the trigger (the toolbar is over the shape), false below. */
	above: boolean
	/** The height available for the grid on its side, in screen pixels; it scrolls past it. */
	maxHeight: number
	/** Told each time the grid opens or closes, so that the bar is measured again. */
	onOpenChange?: (open: boolean) => void
	/** Called with the hex of the chosen colour, never the default: the caller maps it. */
	onChoose: (hex: string) => void
	/** An optional first swatch, "Automatic", that a later text colour reuses (design D7). */
	automatic?: AutomaticSwatch
}

/** Side of a swatch and of the trigger's disc, in screen pixels. */
const SWATCH_SIZE = 18
const TRIGGER_SIZE = 18
const COLUMNS = 4

const MENU: CSSProperties = {
	display: 'flex',
	flexDirection: 'column',
	gap: 4,
	alignItems: 'flex-start',
}

const GRID: CSSProperties = {
	display: 'grid',
	gridTemplateColumns: `repeat(${COLUMNS}, 32px)`,
	gap: 2,
	overflowY: 'auto',
}

const GROUP: CSSProperties = { margin: 0, padding: 0, border: 0, minWidth: 0 }

/** A disc of a colour, with a ring so that white reads on a white bar. */
function ColorDisc({ color, size }: { color: string; size: number }) {
	return (
		<span
			aria-hidden="true"
			data-part="color-disc"
			data-color={color}
			style={{
				display: 'block',
				boxSizing: 'border-box',
				width: size,
				height: size,
				borderRadius: '50%',
				border: '1px solid #b0b0b0',
				background: color,
			}}
		/>
	)
}

/**
 * The reusable colour sub-menu (icon-discs, design D7): one icon button that shows the current
 * colour and opens a popover grid of swatches, the way the avatar toolbar opens its grid of faces.
 * It opens on the side the toolbar has room for, closes on a press outside, on Escape (and nothing
 * else) and on a choice, and it decides no rule: it sends the chosen colour to its caller, which
 * sends one command to the core. The optional first swatch is the house of the text colour of a
 * later change; this one passes none.
 */
export function ColorMenu({
	swatches = ICON_COLORS,
	value,
	defaultColor = WHITE,
	testId = 'shape-icon-color',
	label,
	gridLabel,
	t,
	above,
	maxHeight,
	onOpenChange,
	onChoose,
	automatic,
}: Props) {
	const ref = useRef<HTMLDivElement>(null)
	const [open, setOpen] = useState(false)

	// A press outside closes the grid and acts as it would have with no grid. Escape closes the
	// grid and nothing else: it is taken before it reaches the board.
	useEffect(() => {
		if (!open) return
		const outside = (e: PointerEvent) => {
			if (!(e.target instanceof Element) || ref.current?.contains(e.target)) return
			// The commands of the page (the language among them) leave the grid open.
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
	const current = value ?? defaultColor

	return (
		<div ref={ref} style={{ ...MENU, flexDirection: above ? 'column-reverse' : 'column' }}>
			<IconButton
				label={label}
				testId={testId}
				aria-haspopup="true"
				aria-expanded={open}
				data-color={current}
				onMouseDown={keepFocus}
				onClick={() => setOpen(!open)}
			>
				<ColorDisc color={current} size={TRIGGER_SIZE} />
			</IconButton>
			{open && (
				<fieldset aria-label={gridLabel} style={GROUP}>
					<div data-testid="color-palette" style={{ ...GRID, maxHeight }}>
						{automatic && (
							<IconButton
								label={automatic.label}
								testId="color-automatic"
								pressed={automatic.current}
								onMouseDown={keepFocus}
								onClick={() => {
									setOpen(false)
									automatic.onChoose()
								}}
							>
								<ColorDisc color={automatic.color ?? WHITE} size={SWATCH_SIZE} />
							</IconButton>
						)}
						{swatches.map((swatch) => (
							<IconButton
								key={swatch.hex}
								label={t(swatch.nameKey)}
								testId={`color-${swatch.hex.slice(1)}`}
								// With an Automatic swatch a held colour is the only pressed one: a shape
								// with no colour marks Automatic, whatever the colour of its kind
								// (spec `text-style`, design D6).
								pressed={
									automatic ? value !== undefined && swatch.hex === value : swatch.hex === current
								}
								onMouseDown={keepFocus}
								onClick={() => {
									setOpen(false)
									onChoose(swatch.hex)
								}}
							>
								<ColorDisc color={swatch.hex} size={SWATCH_SIZE} />
							</IconButton>
						))}
					</div>
				</fieldset>
			)}
		</div>
	)
}
