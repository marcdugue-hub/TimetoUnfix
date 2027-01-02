import { useEffect, useRef, useState } from 'react'
import type { Key } from '../i18n'
import type { NavigationMode } from './board/navigation'
import { IconButton, UiIcon } from './IconButton'
import { useTooltip } from './Tooltip'
import { atZoomMax, atZoomMin, wholePercentText } from './zoom'

/** The four levels of the menu, in the order they are shown. */
const LEVELS = [0.25, 0.5, 1, 1.5] as const

interface Props {
	/** The zoom of the camera, published by the gateway after every delta. */
	zoom: number
	t: (key: Key) => string
	/** Zooms to a level about the centre of the visible board area. */
	onZoomTo: (level: number) => void
	/** One ten-point step, the one the zoom keys take; nothing at a bound. */
	onStep: (direction: 1 | -1) => void
	/** Fits the content of the current page in the board area (change `zoom-shortcuts-fit`). */
	onFit: () => void
	/** The laser pointer mode: a state of the page, not a kind, not a zoom (`laser-pointer`). */
	laser: boolean
	onLaser: (on: boolean) => void
	/** The permanent Hand tool: a state of the page, not a kind (change `hand-tool`). */
	handTool: boolean
	onHandTool: (on: boolean) => void
	/** The navigation mode of the wheel, a preference of the local profile (`mouse-wheel-zoom`). */
	navigation: NavigationMode
	onNavigation: (mode: NavigationMode) => void
}

/**
 * The cluster fixed at the bottom right of the board area (changes `zoom-controls` and
 * `top-bar-split`, design D5): the group of the navigation choice, Trackpad then Mouse (change
 * `mouse-wheel-zoom`, design D3), a small vertical separator, a group named after the zoom — minus, the current zoom as a whole
 * percentage with its menu of four levels, plus — then a small vertical separator, the Hand toggle
 * (change `hand-tool`, design D4) and the laser pointer toggle, which closes the cluster; the two
 * pointer modes of the board share the space after the separator with no line between them. The container is what the spec calls the cluster; the
 * zoom commands keep a group of their own, so that a control that does not zoom never sits in it.
 * The cluster keeps `data-text-ui` around the zoom group, so that a zoom neither ends an open text
 * nor becomes an undo step: a command here relays a camera input and nothing else.
 */
export function ZoomControls({
	zoom,
	t,
	onZoomTo,
	onStep,
	onFit,
	laser,
	onLaser,
	handTool,
	onHandTool,
	navigation,
	onNavigation,
}: Props) {
	const [open, setOpen] = useState(false)
	const root = useRef<HTMLDivElement>(null)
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
	// between the entries (the four levels and the fit entry). Enter and Space are the native press of the focused entry.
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
				const items = [
					...element.querySelectorAll<HTMLElement>('[role="menuitemradio"], [role="menuitem"]'),
				]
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
		<div ref={root} data-testid="zoom-controls" className="zoom-cluster">
			<fieldset aria-label={t('zoom.navigation')} data-text-ui="" className="zoom-controls">
				<IconButton
					label={t('zoom.navigation.trackpad')}
					testId="navigation-trackpad"
					placement="above"
					hint={navigation === 'trackpad' ? undefined : t('zoom.navigation.toTrackpad')}
					className={navigation === 'trackpad' ? '' : 'navigation-muted'}
					pressed={navigation === 'trackpad'}
					onClick={() => onNavigation('trackpad')}
				>
					<UiIcon name="ui-navigation-trackpad" />
				</IconButton>
				<IconButton
					label={t('zoom.navigation.mouse')}
					testId="navigation-mouse"
					placement="above"
					hint={navigation === 'mouse' ? undefined : t('zoom.navigation.toMouse')}
					className={navigation === 'mouse' ? '' : 'navigation-muted'}
					pressed={navigation === 'mouse'}
					onClick={() => onNavigation('mouse')}
				>
					<UiIcon name="ui-navigation-mouse" />
				</IconButton>
			</fieldset>
			<span className="zoom-separator" data-testid="zoom-navigation-separator" aria-hidden="true" />
			<fieldset aria-label={t('zoom.group')} data-text-ui="" className="zoom-controls">
				<IconButton
					label={t('zoom.out')}
					testId="zoom-out"
					aria-disabled={atZoomMin(zoom)}
					onClick={() => onStep(-1)}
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
							{/* biome-ignore lint/a11y/useSemanticElements: an hr inside role=menu is not a menu child */}
							<div role="separator" className="menu-separator" data-testid="zoom-fit-separator" />
							<button
								type="button"
								role="menuitem"
								className="menu-item menu-item-keyed"
								data-testid="zoom-fit"
								data-text-ui=""
								aria-keyshortcuts="Shift+1"
								onClick={() => {
									onFit()
									close()
								}}
							>
								<span>{t('zoom.fit')}</span>
								<span className="menu-key" aria-hidden="true">
									Shift+1
								</span>
							</button>
						</div>
					)}
				</div>
				<IconButton
					label={t('zoom.in')}
					testId="zoom-in"
					aria-disabled={atZoomMax(zoom)}
					onClick={() => onStep(1)}
				>
					<UiIcon name="ui-zoom-in" />
				</IconButton>
				{tooltip}
			</fieldset>
			<span className="zoom-separator" data-testid="zoom-laser-separator" aria-hidden="true" />
			<IconButton
				label={t('zoom.hand')}
				testId="hand-tool"
				placement="above"
				pressed={handTool}
				data-text-ui=""
				onClick={() => onHandTool(!handTool)}
			>
				<UiIcon name="ui-hand" />
			</IconButton>
			<IconButton
				label={t('toolbar.laser')}
				testId="laser-tile"
				placement="above-end"
				pressed={laser}
				data-laser-tile=""
				onClick={() => onLaser(!laser)}
			>
				<UiIcon name="ui-laser" />
			</IconButton>
		</div>
	)
}
