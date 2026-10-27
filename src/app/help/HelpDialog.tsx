import {
	type KeyboardEvent as ReactKeyboardEvent,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from 'react'
import type { Key } from '../../i18n'
import { platformNow } from '../board/key-bindings'
import { CREDITS } from './credits'
import { renderKeys, SHORTCUT_GROUPS } from './shortcuts'

export interface HelpDialogProps {
	/** The dialog is open while the page says so (change `help-dialog`, design D1). */
	open: boolean
	t: (key: Key) => string
	/** Called from the dialog's own `close` event, whichever way it was closed. */
	onClose: () => void
	/** Opens an address outside the application, through the host adapter. */
	onOpenLink: (url: string) => void
}

type Tab = 'shortcuts' | 'licenses'

/**
 * The Help dialog: a native `<dialog>` opened with `showModal()`, which makes the rest of the page
 * inert, contains the focus and handles Escape itself (change `help-dialog`, design D1). It holds
 * two tabs: the Shortcuts tab maps over the one table of `shortcuts.ts` and the Licenses and
 * credits tab over `credits.ts`. Nothing here reaches the board, the document or the history.
 */
export function HelpDialog({ open, t, onClose, onOpenLink }: HelpDialogProps) {
	const dialog = useRef<HTMLDialogElement>(null)
	const shortcutsTab = useRef<HTMLButtonElement>(null)
	const licensesTab = useRef<HTMLButtonElement>(null)
	const [tab, setTab] = useState<Tab>('shortcuts')
	// The platform of the session, read once: it does not change while the page lives.
	const [platform] = useState(platformNow)

	// The page owns the open state; the element follows it. The tab starts on Shortcuts every time
	// the dialog opens, so that a second opening never shows the tab of the last time.
	useLayoutEffect(() => {
		const element = dialog.current
		if (!element) return
		if (open && !element.open) {
			setTab('shortcuts')
			element.showModal()
		} else if (!open && element.open) {
			element.close()
		}
	}, [open])

	// The state is cleared from the element's own event only, so that Escape, the close button and
	// a programmatic close cannot disagree.
	useEffect(() => {
		const element = dialog.current
		if (!element) return
		const closed = () => onClose()
		element.addEventListener('close', closed)
		return () => element.removeEventListener('close', closed)
	}, [onClose])

	const close = () => dialog.current?.close()

	/**
	 * Wraps the focus at the ends of the dialog. The native modal contains the focus already, but
	 * Chromium leaves the element for the body when the last control is the scrollable panel, so
	 * the wrap is done here and the scenario holds on every engine (design D1).
	 */
	const onDialogKey = (event: ReactKeyboardEvent<HTMLDialogElement>) => {
		if (event.key !== 'Tab') return
		const element = dialog.current
		if (!element) return
		const focusables = [
			...element.querySelectorAll<HTMLElement>('button, a[href], [role="tabpanel"]'),
		].filter((node) => node.getClientRects().length > 0 && !node.hasAttribute('disabled'))
		const first = focusables[0]
		const last = focusables[focusables.length - 1]
		const active = document.activeElement
		if (!event.shiftKey && active === last) {
			event.preventDefault()
			first?.focus()
		} else if (event.shiftKey && active === first) {
			event.preventDefault()
			last?.focus()
		}
	}

	/** The arrows move between the two tabs, as the tab list of a dialog does. */
	const onTabKey = (event: ReactKeyboardEvent) => {
		if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
		event.preventDefault()
		const next: Tab = tab === 'shortcuts' ? 'licenses' : 'shortcuts'
		setTab(next)
		requestAnimationFrame(() =>
			(next === 'shortcuts' ? shortcutsTab : licensesTab).current?.focus(),
		)
	}

	return (
		<dialog
			ref={dialog}
			className="help-dialog"
			data-testid="help-dialog"
			aria-label={t('help.dialog')}
			onKeyDown={onDialogKey}
		>
			<header className="help-header">
				<h2 className="help-title">{t('help.dialog')}</h2>
				<span className="help-version" data-testid="help-version">
					unFIX board {t('help.version')} {__APP_VERSION__}
				</span>
				<button
					type="button"
					className="help-close"
					data-testid="help-close"
					aria-label={t('help.close')}
					onClick={close}
				>
					×
				</button>
			</header>
			<div className="help-tabs" role="tablist" aria-label={t('help.dialog')}>
				<button
					ref={shortcutsTab}
					type="button"
					role="tab"
					id="help-tab-shortcuts"
					className="help-tab"
					data-testid="help-tab-shortcuts"
					aria-selected={tab === 'shortcuts'}
					aria-controls="help-panel-shortcuts"
					onClick={() => setTab('shortcuts')}
					onKeyDown={onTabKey}
				>
					{t('help.tab.shortcuts')}
				</button>
				<button
					ref={licensesTab}
					type="button"
					role="tab"
					id="help-tab-licenses"
					className="help-tab"
					data-testid="help-tab-licenses"
					aria-selected={tab === 'licenses'}
					aria-controls="help-panel-licenses"
					onClick={() => setTab('licenses')}
					onKeyDown={onTabKey}
				>
					{t('help.tab.licenses')}
				</button>
			</div>
			{tab === 'shortcuts' ? (
				<div
					role="tabpanel"
					id="help-panel-shortcuts"
					className="help-panel"
					data-testid="help-panel-shortcuts"
					aria-labelledby="help-tab-shortcuts"
				>
					{SHORTCUT_GROUPS.map((group) => (
						<section key={group.id} className="help-group" data-testid={`help-group-${group.id}`}>
							<h3 className="help-group-title">{t(group.label)}</h3>
							<dl className="help-rows">
								{group.shortcuts.map((shortcut) => (
									<div
										key={shortcut.id}
										className="help-row"
										data-testid={`help-shortcut-${shortcut.id}`}
									>
										<dt>{t(shortcut.label)}</dt>
										<dd>{renderKeys(shortcut.keys, platform)}</dd>
									</div>
								))}
							</dl>
						</section>
					))}
				</div>
			) : (
				<div
					role="tabpanel"
					id="help-panel-licenses"
					className="help-panel"
					data-testid="help-panel-licenses"
					aria-labelledby="help-tab-licenses"
				>
					<ul className="help-credits" data-testid="help-credits">
						{CREDITS.map((credit) => (
							<li key={credit.id} className="help-credit" data-testid={`help-credit-${credit.id}`}>
								<strong className="help-credit-name" data-testid={`help-credit-name-${credit.id}`}>
									{credit.name}
								</strong>
								<div className="help-credit-field">
									<span className="help-credit-label">{t('help.column.source')}</span>
									<span data-testid={`help-credit-source-${credit.id}`}>{credit.source}</span>
								</div>
								<div className="help-credit-field">
									<span className="help-credit-label">{t('help.column.license')}</span>
									<span data-testid={`help-credit-license-${credit.id}`}>{credit.license}</span>
								</div>
								<a
									className="help-credit-link"
									data-testid={`help-credit-link-${credit.id}`}
									href={credit.url}
									rel="noreferrer noopener"
									onClick={(event) => {
										// The address opens in the outside world, never in this page.
										event.preventDefault()
										onOpenLink(credit.url)
									}}
								>
									{credit.url}
								</a>
							</li>
						))}
					</ul>
				</div>
			)}
		</dialog>
	)
}
