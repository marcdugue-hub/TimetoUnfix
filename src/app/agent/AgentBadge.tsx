import type { Key } from '../../i18n'

export interface AgentBadgeProps {
	t: (key: Key) => string
	/** The client names of the open sessions, the last opened last. */
	sessions: readonly string[]
	/** Opens the Agent skill dialog at its Live mode section. */
	onOpen: () => void
	ref?: React.Ref<HTMLButtonElement>
}

/**
 * The badge of the top bar while an agent is connected (spec `agent-mcp`, "A badge shows that an
 * agent is connected"; design D7): "Agent connected", then the client name of the last session
 * opened when it gave one. Pressing it opens the Agent skill dialog.
 */
export function AgentBadge({ t, sessions, onOpen, ref }: AgentBadgeProps) {
	if (sessions.length === 0) return null
	const name = sessions[sessions.length - 1] ?? ''
	const text = name === '' ? t('agentLive.connected') : `${t('agentLive.connected')} · ${name}`
	return (
		<button
			ref={ref}
			type="button"
			className="agent-badge"
			data-testid="agent-badge"
			aria-haspopup="dialog"
			onClick={onOpen}
		>
			<span className="agent-badge-dot" aria-hidden="true" />
			{text}
		</button>
	)
}
