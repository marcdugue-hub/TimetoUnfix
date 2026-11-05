import { type CSSProperties, useId, useRef, useState } from 'react'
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
	const buttonRef = useRef<HTMLButtonElement>(null)
	return (
		// The wrapper holds the button and the panel, so that the gap between them is part of it. The
		// handlers are on the wrapper because the button's own `onFocus` belongs to its tooltip.
		// biome-ignore lint/a11y/noStaticElementInteractions: it only listens, the controls inside are the interactive elements
		<div
			className="behavior-menu"
			// Hover unfolds; a touch has no hover, its tap unfolds through the click (design D4).
			onPointerEnter={(e) => {
				if (e.pointerType !== 'touch') setOpen(true)
			}}
			// Keyboard focus on the button unfolds.
			onFocus={(e) => {
				if ((e.target as EventTarget) === buttonRef.current) setOpen(true)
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
