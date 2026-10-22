import { useEffect, useRef, useState } from 'react'
import type { Key } from '../i18n'
import { IconButton, UiIcon } from './IconButton'
import { useTooltip } from './Tooltip'
import { atZoomMax, atZoomMin, stepZoom, wholePercentText } from './zoom'

/** The four levels of the menu, in the order they are shown. */
const LEVELS = [0.25, 0.5, 1, 1.5] as const

interface Props {
	/** The zoom of the camera, published by the gateway after every delta. */
	zoom: number
	t: (key: Key) => string
	/** Zooms to a level about the centre of the visible board area. */
	onZoomTo: (level: number) => void
}

/**
 * The zoom cluster fixed at the bottom right of the board area (change `zoom-controls`, design
 * D3 and D5): minus, the current zoom as a whole percentage, plus, and above the number a menu
 * of four levels. It keeps `data-text-ui`, so that a command here neither ends an open text nor
 * becomes an undo step: every command relays a camera input and nothing else.
 */
export function ZoomControls({ zoom, t, onZoomTo }: Props) {
	const [open, setOpen] = useState(false)
	const root = useRef<HTMLFieldSetElement>(null)
	const button = useRef<HTMLButtonElement>(null)
	const name = `${t('zoom.level')}, ${wholePercentText(zoom)}`
	const { handlers, tooltip } = useTooltip(name)

	// The focus moves into the menu when it opens: the checked level, else the first entry.
	useEffect(() => {
		if (!open) return
		const menu = root.current?.querySelector<HTMLElement>('[role="menu"]')
		const checked = menu?.querySelector<HTMLElement>('[aria-checked="true"]')
		;(checked ?? menu?.querySelector<HTMLElement>('[role="menuitemradio"]'))?.focus()
	}, [open])

	// A press outside closes the menu without a change; the press still acts where it landed.
	useEffect(() => {
		if (!open) return
		const outside = (e: PointerEvent) => {
			if (e.target instanceof Node && !root.current?.contains(e.target)) setOpen(false)
		}
		document.addEventListener('pointerdown', outside, true)
		return () => document.removeEventListener('pointerdown', outside, true)
	}, [open])

	// The keys of the open menu: Escape closes it and does not reach the board, the arrows move
	// between the four entries. Enter and Space are the native press of the focused entry.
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

	const close = () => {
		setOpen(false)
		button.current?.focus()
	}

	return (
		<fieldset
			ref={root}
			aria-label={t('zoom.group')}
			data-testid="zoom-controls"
			data-text-ui=""
			className="zoom-controls"
		>
			<IconButton
				label={t('zoom.out')}
				testId="zoom-out"
				aria-disabled={atZoomMin(zoom)}
				onClick={() => {
					if (!atZoomMin(zoom)) onZoomTo(stepZoom(zoom, -1))
				}}
			>
				<UiIcon name="ui-zoom-out" />
			</IconButton>
			<div style={{ position: 'relative' }}>
				<button
					ref={button}
					type="button"
					className="zoom-level"
					data-testid="zoom-level"
					data-text-ui=""
					aria-label={name}
					aria-haspopup="menu"
					aria-expanded={open}
					{...handlers}
					onClick={() => setOpen(!open)}
				>
					{wholePercentText(zoom)}
				</button>
				{open && (
					<div
						role="menu"
						aria-label={t('zoom.levels')}
						className="menu menu-above"
						data-testid="zoom-menu"
						data-text-ui=""
					>
						{LEVELS.map((level) => (
							<button
								key={level}
								type="button"
								role="menuitemradio"
								aria-checked={zoom === level}
								className="menu-item"
								data-testid={`zoom-option-${Math.round(level * 100)}`}
								data-text-ui=""
								onClick={() => {
									onZoomTo(level)
									close()
								}}
							>
								{wholePercentText(level)}
							</button>
						))}
					</div>
				)}
			</div>
			<IconButton
				label={t('zoom.in')}
				testId="zoom-in"
				aria-disabled={atZoomMax(zoom)}
				onClick={() => {
					if (!atZoomMax(zoom)) onZoomTo(stepZoom(zoom, 1))
				}}
			>
				<UiIcon name="ui-zoom-in" />
			</IconButton>
			{tooltip}
		</fieldset>
	)
}
