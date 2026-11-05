import {
	type CSSProperties,
	useCallback,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from 'react'
import type { Key } from '../i18n'
import { IconButton, UiIcon } from './IconButton'
import { BEHAVIOR_BUTTON, BEHAVIOR_SWITCHES } from './topBar'

/** The state and the setter of one switch of the panel. */
export interface BehaviorState {
	on: boolean
	set: (enabled: boolean) => void
}

interface Props {
	t: (key: Key) => string
	/** The state and the setter of every switch, by its test id. */
	switches: Record<string, BehaviorState>
}

/** How long the pointer may be away from the button and the panel before the panel folds, in ms. */
const FOLD_DELAY_MS = 300

/** The look of the row of switches in the panel: the look of a group of the bar. */
const PANEL_BAR: CSSProperties = {
	display: 'flex',
	flexWrap: 'wrap',
	alignItems: 'center',
	gap: 4,
	padding: 6,
	background: '#fff',
	border: '1px solid #d0d0d0',
	borderRadius: 6,
}

/**
 * The one button of the Display group and the panel of the seven switches it unfolds (change
 * `top-bar-tidy`, spec `icon-toolbar`, design D3 and D4). The panel is always in the DOM and hidden
 * while it is folded, so that `aria-controls` names an element that exists and the state of a switch
 * stays readable.
 */
export function BehaviorMenu({ t, switches }: Props) {
	const panelId = useId()
	const [open, setOpen] = useState(false)
	const root = useRef<HTMLDivElement>(null)
	const buttonRef = useRef<HTMLButtonElement>(null)
	const panel = useRef<HTMLFieldSetElement>(null)
	const timer = useRef<number | undefined>(undefined)
	// Put on while the focus goes back to the button after a fold, so that the focus does not
	// unfold the panel again (design D5).
	const ignoreFocus = useRef(false)

	const cancelFold = useCallback(() => window.clearTimeout(timer.current), [])
	useEffect(() => cancelFold, [cancelFold])

	/** Folds the panel; with `refocus`, a focus that was inside goes to the button (design D5). */
	const fold = useCallback(
		(refocus: boolean) => {
			cancelFold()
			setOpen(false)
			const button = buttonRef.current
			if (refocus && button && root.current?.contains(document.activeElement)) {
				if (document.activeElement !== button) {
					ignoreFocus.current = true
					button.focus()
					window.setTimeout(() => {
						ignoreFocus.current = false
					}, 0)
				}
			}
		},
		[cancelFold],
	)

	// The panel is right-aligned with the button; when the bar has wrapped the button is at the left
	// and the panel would leave the page, so it is shifted back inside (design D6).
	useLayoutEffect(() => {
		const element = panel.current
		if (!open || !element) return
		const keepInside = () => {
			element.style.transform = ''
			const box = element.getBoundingClientRect()
			const margin = 12
			const right = document.documentElement.clientWidth - margin
			const dx = box.left < margin ? margin - box.left : box.right > right ? right - box.right : 0
			if (dx !== 0) element.style.transform = `translateX(${dx}px)`
		}
		keepInside()
		window.addEventListener('resize', keepInside)
		return () => window.removeEventListener('resize', keepInside)
	}, [open])

	// A press outside the button and the panel folds the panel, whatever it lands on.
	useEffect(() => {
		if (!open) return
		const outside = (e: PointerEvent) => {
			if (e.target instanceof Node && root.current?.contains(e.target)) return
			fold(false)
		}
		document.addEventListener('pointerdown', outside, true)
		return () => document.removeEventListener('pointerdown', outside, true)
	}, [open, fold])

	return (
		// The wrapper holds the button and the panel, so that the gap between them is part of it. The
		// handlers are on the wrapper because the button's own `onFocus` belongs to its tooltip.
		// biome-ignore lint/a11y/noStaticElementInteractions: it only listens, the controls inside are the interactive elements
		<div
			ref={root}
			className="behavior-menu"
			// Hover unfolds; a touch has no hover, its tap unfolds through the click (design D4).
			onPointerEnter={(e) => {
				if (e.pointerType === 'touch') return
				cancelFold()
				setOpen(true)
			}}
			// The pointer away from both for about 300 ms folds, a pointer that comes back keeps it.
			onPointerLeave={(e) => {
				if (e.pointerType === 'touch') return
				cancelFold()
				timer.current = window.setTimeout(() => fold(true), FOLD_DELAY_MS)
			}}
			// Keyboard focus on the button unfolds.
			onFocus={(e) => {
				if ((e.target as EventTarget) !== buttonRef.current) return
				if (ignoreFocus.current) {
					ignoreFocus.current = false
					return
				}
				setOpen(true)
			}}
			// The focus leaving both the button and the panel folds, where it goes.
			onBlur={(e) => {
				if (e.relatedTarget instanceof Node && root.current?.contains(e.relatedTarget)) return
				fold(false)
			}}
			// Escape folds and puts the focus on the button, and reaches nothing else.
			onKeyDown={(e) => {
				if (e.key !== 'Escape' || !open) return
				e.preventDefault()
				e.stopPropagation()
				fold(true)
			}}
		>
			<IconButton
				ref={buttonRef}
				// A click unfolds and never folds (design D4).
				onClick={() => setOpen(true)}
				label={t(BEHAVIOR_BUTTON.label)}
				testId={BEHAVIOR_BUTTON.id}
				aria-expanded={open}
				aria-controls={panelId}
			>
				<UiIcon name={BEHAVIOR_BUTTON.icon} />
			</IconButton>
			<fieldset
				ref={panel}
				id={panelId}
				className="behavior-panel"
				data-testid="behavior-panel"
				aria-label={t(BEHAVIOR_BUTTON.label)}
				hidden={!open}
			>
				<div style={PANEL_BAR}>
					{BEHAVIOR_SWITCHES.map((command) => {
						const state = switches[command.id]
						return (
							<IconButton
								key={command.id}
								label={t(command.label)}
								testId={command.id}
								checked={state?.on ?? false}
								onClick={() => state?.set(!state.on)}
							>
								<UiIcon name={state?.on ? command.iconOn : command.iconOff} />
							</IconButton>
						)
					})}
				</div>
			</fieldset>
		</div>
	)
}
