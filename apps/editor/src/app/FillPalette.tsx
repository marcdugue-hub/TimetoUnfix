import { type CSSProperties, useRef } from 'react'
import type { Key } from '../i18n'
import { FillSwatch } from './FillSwatch'
import { IconButton } from './IconButton'
import { SubPalette } from './SubPalette'

/** One swatch of the fill palette: "No fill" holds no colour. */
interface FillChoice {
	/** The end of its `data-testid`: `none`, `ffffff`, `e8e8e8`, and so on. */
	key: string
	nameKey: Key
	color?: string
}

/** The seven fills, in the order of the palette: no fill, white, then the five greys. */
export const FILL_CHOICES: readonly FillChoice[] = [
	{ key: 'none', nameKey: 'base.fill.none' },
	{ key: 'ffffff', nameKey: 'base.fill.white', color: '#ffffff' },
	{ key: 'e8e8e8', nameKey: 'base.fill.lightest', color: '#e8e8e8' },
	{ key: 'd4d4d4', nameKey: 'base.fill.light', color: '#d4d4d4' },
	{ key: 'bfbfbf', nameKey: 'base.fill.medium', color: '#bfbfbf' },
	{ key: 'a6a6a6', nameKey: 'base.fill.dark', color: '#a6a6a6' },
	{ key: '8c8c8c', nameKey: 'base.fill.darkest', color: '#8c8c8c' },
]

const COLUMNS = 4
const SWATCH_SIZE = 16

const GRID: CSSProperties = {
	display: 'grid',
	gridTemplateColumns: `repeat(${COLUMNS}, 32px)`,
	gap: 2,
}

interface Props {
	/** The fill of the Base, `undefined` for no fill. */
	value: string | undefined
	/** The accessible name and the tooltip of the fill button. */
	label: string
	/** The accessible name of the palette. */
	paletteLabel: string
	t: (key: Key) => string
	open: boolean
	onToggle: () => void
	onClose: () => void
	onChoose: (fill: string | undefined) => void
}

/**
 * The fill of a Base behind one button (spec `base-toolbar`, design D4): the button shows the fill
 * the Base holds, and opens the palette of the seven swatches instead of growing the toolbar. It
 * decides no rule: a swatch sends the one command to the gateway and the core makes the one history
 * entry, ignoring a fill the Base already holds.
 */
export function FillPalette({
	value,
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
	const choose = (fill: string | undefined) => {
		onClose()
		onChoose(fill)
	}

	return (
		<>
			<IconButton
				ref={trigger}
				label={label}
				testId="base-fill"
				aria-haspopup="true"
				aria-expanded={open}
				data-fill={value ?? 'none'}
				onMouseDown={keepFocus}
				onClick={onToggle}
			>
				<FillSwatch color={value} size={SWATCH_SIZE} />
			</IconButton>
			<SubPalette
				open={open}
				label={paletteLabel}
				testId="base-fill-palette"
				trigger={trigger}
				onClose={onClose}
			>
				<div style={GRID}>
					{FILL_CHOICES.map((choice) => (
						<IconButton
							key={choice.key}
							label={t(choice.nameKey)}
							testId={`base-fill-${choice.key}`}
							// A colour the palette does not offer keeps no swatch pressed, not "No fill".
							pressed={value === choice.color}
							onMouseDown={keepFocus}
							onClick={() => choose(choice.color)}
						>
							<FillSwatch color={choice.color} size={SWATCH_SIZE} />
						</IconButton>
					))}
				</div>
			</SubPalette>
		</>
	)
}
