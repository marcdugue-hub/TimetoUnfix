import type { CSSProperties } from 'react'

interface Props {
	/** The text shown ("Following Ada"). */
	text: string
}

const STATUS: CSSProperties = {
	display: 'flex',
	alignItems: 'center',
	height: 28,
	padding: '0 10px',
	font: '500 12px system-ui, sans-serif',
	color: '#0b57d0',
	background: '#e8f0fe',
	borderRadius: 14,
	whiteSpace: 'nowrap',
	pointerEvents: 'auto',
}

/**
 * The status of a participant who follows the facilitator, next to the list of participants
 * (change `facilitation`, design D6). Data only: it makes no network call.
 */
export function FollowStatus({ text }: Props) {
	return (
		<span role="status" style={STATUS}>
			{text}
		</span>
	)
}
