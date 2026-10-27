import { type CSSProperties, useRef } from 'react'
import type { Key } from '../i18n'
import { POST_IT_COLORS } from './colors'
import { FillSwatch } from './FillSwatch'
import { IconButton } from './IconButton'
import { SubPalette } from './SubPalette'

const COLUMNS = 3
const SWATCH_SIZE = 16

const GRID: CSSProperties = {
	display: 'grid',
	gridTemplateColumns: `repeat(${COLUMNS}, 32px)`,
	gap: 2,
}

interface Props {
	/** The colour the Post-it holds, or `undefined` for the default of its kind. */
	value: string | undefined
	/** The colour the default swatch draws: the fill of the kind, from its definition. */
	defaultFill: string | undefined
	/** The accessible name and the tooltip of the colour button. */
	label: string
	/** The accessible name of the palette. */
	paletteLabel: string
	t: (key: Key) => string
	open: boolean
	onToggle: () => void
	onClose: () => void
	/** Called with the fill of the swatch, `undefined` for the default colour of the kind. */
	onChoose: (fill: string | undefined) => void
}

/**
 * The six colours of a Post-it behind one button (spec `post-it`, postit-colors design D6): the
 * button shows the colour the note draws and opens the palette of the six pastel swatches in the
 * secondary palette, so that the toolbar keeps its size. A swatch is a small sheet — its fill with
 * the border the note is drawn with — rather than a disc, because a Post-it is a filled sheet. Yellow
 * stands for the default of the kind and sends no colour at all, so the note goes back to the fill
 * and the border of its definition. Each swatch sends one command to the gateway and the core
 * makes the one history entry.
 */
export function PostItColorPalette({
	value,
	defaultFill,
	label,
	paletteLabel,
	t,
	open,
	onToggle,
	onClose,
	onChoose,
}: Props) {
	const trigger = useRef<HTMLButtonElement>(null)
	const keepFocus = (e: { preventDefault(): void }) => e.preventDefault()
	const current = value ?? defaultFill
	// The colours the palette offers: the five pastel fills, then the default of the kind, whose
	// fill comes from the definition and whose id is the first of the table.
	const colours = POST_IT_COLORS.map((colour) => ({
		...colour,
		fill: colour.hex ?? defaultFill,
	}))
	const choose = (fill: string | undefined) => {
		onClose()
		onChoose(fill)
	}

	return (
		<>
			<IconButton
				ref={trigger}
				label={label}
				testId="post-it-color"
				aria-haspopup="true"
				aria-expanded={open}
				data-color={current ?? ''}
				onMouseDown={keepFocus}
				onClick={onToggle}
			>
				<FillSwatch color={current} size={SWATCH_SIZE} />
			</IconButton>
			<SubPalette
				open={open}
				label={paletteLabel}
				testId="post-it-color-palette"
				trigger={trigger}
				onClose={onClose}
			>
				<div style={GRID}>
					{colours.map((colour) => (
						<IconButton
							key={colour.key}
							label={t(colour.nameKey)}
							testId={`post-it-color-${colour.key}`}
							// A colour the palette does not offer keeps no swatch pressed.
							pressed={colour.fill !== undefined && colour.fill === current}
							onMouseDown={keepFocus}
							onClick={() => choose(colour.hex)}
						>
							<FillSwatch color={colour.fill} size={SWATCH_SIZE} />
						</IconButton>
					))}
				</div>
			</SubPalette>
		</>
	)
}
