import type { CSSProperties } from 'react'

/** One avatar of the list: the name it is read by, the initials it shows, its colour. */
export interface Avatar {
	id: string
	label: string
	initials: string
	color: string
}

interface Props {
	/** The name of the list ("Participants"). */
	label: string
	avatars: readonly Avatar[]
	/** The avatar that counts the others beyond eight, if any. */
	more: { label: string; text: string } | null
}

const LIST: CSSProperties = {
	display: 'flex',
	alignItems: 'center',
	gap: 4,
	margin: 0,
	padding: '0 4px',
	listStyle: 'none',
	// The top bar lets the pointer through outside its groups; the list takes it, like a group.
	pointerEvents: 'auto',
}

const AVATAR: CSSProperties = {
	width: 28,
	height: 28,
	borderRadius: '50%',
	display: 'flex',
	alignItems: 'center',
	justifyContent: 'center',
	color: '#fff',
	font: '600 11px system-ui, sans-serif',
	border: '2px solid #fff',
	boxShadow: '0 0 0 1px rgba(0, 0, 0, 0.15)',
	userSelect: 'none',
}

/**
 * The list of the participants of an online board in the top bar (change `presence`, design D7):
 * round avatars with their initials on their colour, named by the participant's name.
 */
export function PresenceList({ label, avatars, more }: Props) {
	return (
		<ul aria-label={label} data-testid="presence-list" style={LIST}>
			{avatars.map((a) => (
				<li
					key={a.id}
					aria-label={a.label}
					title={a.label}
					style={{ ...AVATAR, background: a.color }}
				>
					{a.initials}
				</li>
			))}
			{more && (
				<li aria-label={more.label} title={more.label} style={{ ...AVATAR, background: '#5f6368' }}>
					{more.text}
				</li>
			)}
		</ul>
	)
}
