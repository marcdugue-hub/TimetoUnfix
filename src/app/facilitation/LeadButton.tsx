import type { CSSProperties } from 'react'

interface Props {
	/** The name of the button ("Lead the workshop"). */
	label: string
	/** True while this owner leads. */
	pressed: boolean
	onToggle: (on: boolean) => void
}

const BUTTON: CSSProperties = {
	height: 32,
	padding: '0 12px',
	font: 'inherit',
	borderRadius: 16,
	border: '1px solid #d0d0d0',
	cursor: 'pointer',
	whiteSpace: 'nowrap',
	// The top bar lets the pointer through outside its groups; the button takes it.
	pointerEvents: 'auto',
}

/**
 * The toggle of an owner of an online board that makes it the facilitator (change
 * `facilitation`, design D6). Data and a callback only: it makes no network call.
 */
export function LeadButton({ label, pressed, onToggle }: Props) {
	return (
		<button
			type="button"
			aria-pressed={pressed}
			onClick={() => onToggle(!pressed)}
			style={{
				...BUTTON,
				color: pressed ? '#fff' : '#1a1a1a',
				background: pressed ? '#0b57d0' : '#fff',
			}}
		>
			{label}
		</button>
	)
}
