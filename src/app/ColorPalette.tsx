import { type CSSProperties, useRef } from 'react'
import type { Key } from '../i18n'
import { type ColorSwatch, LIGHT_COLORS, PICKER_COLORS, WHITE } from './colors'
import { IconButton } from './IconButton'
import { SubPalette } from './SubPalette'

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
	/** The colours offered, in the order of the grid: the fifteen of the shared palette by default. */
	swatches?: readonly ColorSwatch[]
	/** The current colour, or `undefined` for the default. */
	value: string | undefined
	/** The colour shown when no value is held: white for a disc, the colour of the kind for a text. */
	defaultColor?: string
	/** The `data-testid` of the trigger: `shape-icon-color`, or `text-color` for a text colour. */
	testId?: string
	/** The accessible name and the tooltip of the trigger. */
	label: string
	/** The accessible name of the palette. */
	paletteLabel: string
	t: (key: Key) => string
	/** True while this palette is the open one of its toolbar. */
	open: boolean
	/** Told to open this palette, or to close it when it is the open one. */
	onToggle: () => void
	/** Told to close the palette without a choice. */
	onClose: () => void
	/** Called with the hex of the chosen colour, never the default: the caller maps it. */
	onChoose: (hex: string) => void
	/** An optional first swatch, "Automatic", that a text colour reuses (design D7). */
	automatic?: AutomaticSwatch
	/**
	 * True for a picker that asks for a fill: the twelve light tones follow the fifteen swatches,
	 * each in the column of its strong tone (colors-palette, design D4): the fill color of a free
	 * shape (shape-style).
	 */
	light?: boolean
	/**
	 * The colour marked as pressed, when it is not the one the button shows: `null` marks none (the
	 * selected free shapes hold different colours, shape-style design D9). Absent, the shown
	 * colour is the marked one.
	 */
	marked?: string | null
	/**
	 * The filled slots of the document colours, in slot order (change `document-colors`, design
	 * D7): a row of their own after the other rows, shown only when one is filled.
	 */
	documentColors?: readonly DocumentSwatch[]
	/**
	 * The slot the field of every element the picker sets references, or `null`/absent for none:
	 * that swatch of the row is the only pressed one, and no swatch of the palette is pressed.
	 */
	markedSlot?: number | null
	/** Called with the slot of a chosen document colour; the caller sends it with its hex. */
	onChooseSlot?: (slot: number, hex: string) => void
}

/** No document colour: the default of a toolbar that is given none. */
export const NO_DOCUMENT_COLORS: readonly DocumentSwatch[] = []

/** A filled slot of the document colours as a picker shows it. */
export interface DocumentSwatch {
	slot: number
	hex: string
	name?: string
}

/** Side of a swatch and of the trigger's disc, in screen pixels. */
const SWATCH_SIZE = 18
const TRIGGER_SIZE = 18
/** The fifteen swatches of the shared palette lie in five columns by three rows (design D3). */
const COLUMNS = 5

const GRID: CSSProperties = {
	display: 'grid',
	gridTemplateColumns: `repeat(${COLUMNS}, 32px)`,
	gap: 2,
}

/** The thin line between the fifteen swatches and the light tones. */
const DIVIDER: CSSProperties = { height: 1, margin: '4px 0', background: '#d0d0d0' }

/**
 * The column of the first light tone: Red, the first hue, is the fourth swatch of the grid of
 * fifteen, after the three neutrals, so each light tone lies under its strong tone.
 */
const FIRST_LIGHT_COLUMN = 4

/** The row of the Automatic swatch, above the grid and spaced like a row of it. */
const AUTOMATIC_ROW: CSSProperties = { display: 'flex', marginBottom: 2 }

/** A disc of a colour, with a ring so that white reads on a white bar. */
export function ColorDisc({ color, size }: { color: string; size: number }) {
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
 * The reusable colour sub-menu (icon-discs, design D7; `sub-palettes`, design D1 and D3): one icon
 * button that shows the current colour and opens the grid of swatches in the secondary palette, so
 * that the toolbar keeps its size. It decides no rule: it sends the chosen colour to its caller,
 * which sends one command to the core. It shows the fifteen swatches of the shared palette in five
 * columns, the optional Automatic swatch of a text colour on a row of its own above them, and, for a
 * picker that asks for a fill, the twelve light tones after them (colors-palette, design D3, D4).
 */
export function ColorPalette({
	swatches = PICKER_COLORS,
	value,
	defaultColor = WHITE,
	testId = 'shape-icon-color',
	label,
	paletteLabel,
	t,
	open,
	onToggle,
	onClose,
	onChoose,
	automatic,
	light = false,
	marked,
	documentColors = [],
	markedSlot,
	onChooseSlot,
}: Props) {
	// A field that references a slot marks that swatch only (design D7).
	const referenced = markedSlot !== undefined && markedSlot !== null
	const trigger = useRef<HTMLButtonElement>(null)
	const keepFocus = (e: { preventDefault(): void }) => e.preventDefault()
	const current = value ?? defaultColor
	const choose = (hex: string) => {
		onClose()
		onChoose(hex)
	}

	const swatchButton = (swatch: ColorSwatch, style?: CSSProperties) => (
		<IconButton
			key={swatch.hex}
			label={t(swatch.nameKey)}
			testId={`color-${swatch.hex.slice(1)}`}
			// With an Automatic swatch a held colour is the only pressed one: a shape with no colour
			// marks Automatic, whatever the colour of its kind (spec `text-style`, design D6).
			pressed={
				!referenced &&
				(automatic
					? value !== undefined && swatch.hex === value
					: swatch.hex === (marked === undefined ? current : marked))
			}
			onMouseDown={keepFocus}
			onClick={() => choose(swatch.hex)}
			style={style}
		>
			<ColorDisc color={swatch.hex} size={SWATCH_SIZE} />
		</IconButton>
	)

	return (
		<>
			<IconButton
				ref={trigger}
				label={label}
				testId={testId}
				aria-haspopup="true"
				aria-expanded={open}
				data-color={current}
				onMouseDown={keepFocus}
				onClick={onToggle}
			>
				<ColorDisc color={current} size={TRIGGER_SIZE} />
			</IconButton>
			<SubPalette
				open={open}
				label={paletteLabel}
				testId="color-palette"
				trigger={trigger}
				onClose={onClose}
			>
				{automatic && (
					// Automatic sits on a row of its own, above the grid, so that the grid of fifteen is the
					// same in every picker; the keyboard order stays Automatic, then the swatches (design D3).
					<div style={AUTOMATIC_ROW}>
						<IconButton
							label={automatic.label}
							testId="color-automatic"
							pressed={!referenced && automatic.current}
							onMouseDown={keepFocus}
							onClick={() => {
								onClose()
								automatic.onChoose()
							}}
						>
							<ColorDisc color={automatic.color ?? WHITE} size={SWATCH_SIZE} />
						</IconButton>
					</div>
				)}
				<div style={GRID}>{swatches.map((swatch) => swatchButton(swatch))}</div>
				{light && (
					<>
						<div aria-hidden="true" style={DIVIDER} />
						<div style={GRID}>
							{LIGHT_COLORS.map((swatch, i) =>
								swatchButton(swatch, i === 0 ? { gridColumnStart: FIRST_LIGHT_COLUMN } : undefined),
							)}
						</div>
					</>
				)}
				{documentColors.length > 0 && (
					// The document colours come last, after a thin line, in the same five columns; the
					// group is named for assistive technology and draws no word (design D7).
					<>
						<div aria-hidden="true" style={DIVIDER} />
						{/* biome-ignore lint/a11y/useSemanticElements: a row of the grid like the rows above it; a fieldset would bring a border, a padding and a min-width of its own */}
						<div role="group" aria-label={t('color.documentColors')} style={GRID}>
							{documentColors.map((swatch) => (
								<IconButton
									key={swatch.slot}
									label={swatch.name || swatch.hex}
									testId={`doc-color-${swatch.slot}`}
									pressed={swatch.slot === markedSlot}
									onMouseDown={keepFocus}
									onClick={() => {
										onClose()
										onChooseSlot?.(swatch.slot, swatch.hex)
									}}
								>
									<ColorDisc color={swatch.hex} size={SWATCH_SIZE} />
								</IconButton>
							))}
						</div>
					</>
				)}
			</SubPalette>
		</>
	)
}
