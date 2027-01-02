import { type CSSProperties, useRef } from 'react'
import type { Key } from '../i18n'
import { IconButton, UiIcon } from './IconButton'
import { SubPalette } from './SubPalette'
import { FONTS, SYSTEM_STACK } from './text/fonts'

interface Props {
	/** The font key of the shape, or `undefined` for the system font. */
	value: string | undefined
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
	/** Called with the chosen key, or `undefined` for the system font. */
	onChoose: (key: string | undefined) => void
}

const LIST: CSSProperties = {
	display: 'flex',
	flexDirection: 'column',
	gap: 2,
	minWidth: 120,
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

/**
 * The reusable font sub-menu (spec `text-style`, design D6; `sub-palettes`, design D1 and D3): one
 * icon button that opens the list of the system font and the four bundled fonts in the secondary
 * palette, each entry drawn in its own font, so that the toolbar keeps its size. It decides no
 * rule: it sends the chosen key to its caller, which sends one command to the core.
 */
export function FontPalette({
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
	const choose = (key: string | undefined) => {
		onClose()
		onChoose(key)
	}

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
			onClick={() => choose(key)}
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
		<>
			<IconButton
				ref={trigger}
				label={label}
				testId="text-font"
				aria-haspopup="true"
				aria-expanded={open}
				data-font={value ?? ''}
				onMouseDown={keepFocus}
				onClick={onToggle}
			>
				<UiIcon name="ui-text-font" />
			</IconButton>
			<SubPalette
				open={open}
				label={paletteLabel}
				testId="font-palette"
				trigger={trigger}
				onClose={onClose}
			>
				<div style={LIST}>
					{entry(undefined, t('font.system'), SYSTEM_STACK)}
					{FONTS.map((font) => entry(font.key, t(font.nameKey), font.stack))}
				</div>
			</SubPalette>
		</>
	)
}
