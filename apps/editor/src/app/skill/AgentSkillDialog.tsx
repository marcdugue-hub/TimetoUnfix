import {
	type KeyboardEvent as ReactKeyboardEvent,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from 'react'
import type { AgentLiveState, SkillDestination, SkillInstall } from '../../host'
import type { Key } from '../../i18n'

export interface AgentSkillDialogProps {
	/** The dialog is open while the page says so. */
	open: boolean
	t: (key: Key) => string
	/**
	 * Asks the host to install the skill at a destination (change `agent-skill`, design D8): the
	 * folder written, or `null` when the user canceled.
	 */
	onInstall: (destination: SkillDestination) => Promise<SkillInstall | null>
	/** Called from the dialog's own `close` event, whichever way it was closed. */
	onClose: () => void
	/**
	 * The live mode of the agents (change `agent-mcp`, design D7): its state, followed by the page,
	 * and what the section asks the host. Absent where the host has no live mode.
	 */
	live?: AgentLiveSection
	/** The agent badge opened the dialog: its Live mode section is scrolled into view. */
	liveFirst?: boolean
}

/** The state of the live mode and the actions of its section. */
export interface AgentLiveSection {
	state: AgentLiveState
	setEnabled: (enabled: boolean) => void
	regenerate: () => void
	copy: (what: 'token' | 'config') => void
	/** Closes every session. */
	disconnect: () => void
}

/** The controls of the dialog, in the tab order. */
const FOCUSABLE = 'button, input, textarea'

/**
 * The Agent skill dialog (spec `agent-skill`, design D8): a native `<dialog>` opened with
 * `showModal()`, built like the Properties dialog. Two sentences say what the skill is for; two
 * buttons ask the host to install it, and Close (or Escape) closes the dialog. Nothing here
 * reaches the board, the history or the file.
 */
export function AgentSkillDialog({
	open,
	t,
	onInstall,
	onClose,
	live,
	liveFirst,
}: AgentSkillDialogProps) {
	const dialog = useRef<HTMLDialogElement>(null)
	const first = useRef<HTMLButtonElement>(null)
	// The folder of the last install, shown in the status of the dialog.
	const [installed, setInstalled] = useState<string | null>(null)
	// The last install failed.
	const [failed, setFailed] = useState(false)

	const install = (destination: SkillDestination) => {
		void onInstall(destination).then(
			(result) => {
				if (!result) return
				setFailed(false)
				setInstalled(result.path)
			},
			() => {
				setInstalled(null)
				setFailed(true)
			},
		)
	}

	useLayoutEffect(() => {
		const element = dialog.current
		if (!element) return
		if (open && !element.open) {
			element.showModal()
			first.current?.focus()
			if (liveFirst) element.querySelector('[data-testid="agent-live-section"]')?.scrollIntoView()
		} else if (!open && element.open) {
			element.close()
		}
	}, [open, liveFirst])

	useEffect(() => {
		const element = dialog.current
		if (!element) return
		const closed = () => onClose()
		element.addEventListener('close', closed)
		return () => element.removeEventListener('close', closed)
	}, [onClose])

	const close = () => dialog.current?.close()

	// Escape closes the dialog before the window handlers of the board run; Tab stays inside it.
	const onDialogKey = (event: ReactKeyboardEvent<HTMLDialogElement>) => {
		if (event.key === 'Escape') {
			event.preventDefault()
			event.stopPropagation()
			close()
			return
		}
		if (event.key !== 'Tab') return
		const element = dialog.current
		if (!element) return
		const focusables = [...element.querySelectorAll<HTMLElement>(FOCUSABLE)]
		const head = focusables[0]
		const tail = focusables[focusables.length - 1]
		if (!event.shiftKey && document.activeElement === tail) {
			event.preventDefault()
			head?.focus()
		} else if (event.shiftKey && document.activeElement === head) {
			event.preventDefault()
			tail?.focus()
		}
	}

	return (
		<dialog
			ref={dialog}
			className="properties-dialog"
			data-testid="agent-skill-dialog"
			aria-label={t('skill.title')}
			aria-modal="true"
			onKeyDown={onDialogKey}
		>
			<header className="properties-header">
				<h2 className="properties-heading">{t('skill.title')}</h2>
			</header>
			<div className="properties-body">
				<p>{t('skill.intro1')}</p>
				<p>{t('skill.intro2')}</p>
				{installed !== null && (
					<p role="status" data-testid="agent-skill-status">
						{t('skill.installed').replace('{path}', installed)}
					</p>
				)}
				{failed && (
					<p role="alert" data-testid="agent-skill-error">
						{t('skill.failed')}
					</p>
				)}
			</div>
			<div className="properties-actions">
				<button
					ref={first}
					type="button"
					className="properties-action properties-apply"
					data-testid="agent-skill-claude"
					onClick={() => install('claudeCode')}
				>
					{t('skill.installClaude')}
				</button>
				<button
					type="button"
					className="properties-action"
					data-testid="agent-skill-folder"
					onClick={() => install('folder')}
				>
					{t('skill.copyToFolder')}
				</button>
				<button
					type="button"
					className="properties-action"
					data-testid="agent-skill-close"
					onClick={close}
				>
					{t('skill.close')}
				</button>
			</div>
			{live && <LiveSection t={t} live={live} />}
		</dialog>
	)
}

/**
 * The section "Live mode" (spec `agent-skill`, "The Agent skill dialog holds the live mode"): the
 * switch, and while it is on the token and the configuration with their buttons. It changes
 * nothing in the document or the history: the shell holds the preference.
 */
function LiveSection({ t, live }: { t: (key: Key) => string; live: AgentLiveSection }) {
	const { state } = live
	const on = state.enabled && state.token !== null
	return (
		<section
			className="agent-live"
			data-testid="agent-live-section"
			aria-labelledby="agent-live-heading"
		>
			<h3 id="agent-live-heading" className="agent-live-heading">
				{t('agentLive.title')}
			</h3>
			<p>{t('agentLive.intro')}</p>
			<label className="agent-live-switch">
				<input
					type="checkbox"
					role="switch"
					data-testid="agent-live-switch"
					checked={state.enabled}
					aria-checked={state.enabled}
					onChange={(event) => live.setEnabled(event.target.checked)}
				/>
				{t('agentLive.allow')}
			</label>
			{on && (
				<div className="agent-live-fields">
					<label className="agent-live-field">
						<span>{t('agentLive.token')}</span>
						<input
							type="text"
							readOnly
							spellCheck={false}
							data-testid="agent-live-token"
							value={state.token ?? ''}
						/>
					</label>
					<div className="agent-live-buttons">
						<button
							type="button"
							className="properties-action"
							data-testid="agent-live-copy-token"
							onClick={() => live.copy('token')}
						>
							{t('agentLive.copy')}
						</button>
						<button
							type="button"
							className="properties-action"
							data-testid="agent-live-regenerate"
							onClick={live.regenerate}
						>
							{t('agentLive.regenerate')}
						</button>
					</div>
					<label className="agent-live-field">
						<span>{t('agentLive.config')}</span>
						<textarea
							readOnly
							spellCheck={false}
							rows={9}
							data-testid="agent-live-config"
							value={state.config ?? ''}
						/>
					</label>
					<div className="agent-live-buttons">
						<button
							type="button"
							className="properties-action"
							data-testid="agent-live-copy-config"
							onClick={() => live.copy('config')}
						>
							{t('agentLive.copy')}
						</button>
					</div>
					{state.sessions.length > 0 && (
						<div className="agent-live-sessions">
							<span data-testid="agent-live-sessions">
								{state.sessions.map((name) => name || '—').join(', ')}
							</span>
							<button
								type="button"
								className="properties-action"
								data-testid="agent-live-disconnect"
								onClick={live.disconnect}
							>
								{t('agentLive.disconnect')}
							</button>
						</div>
					)}
				</div>
			)}
		</section>
	)
}
