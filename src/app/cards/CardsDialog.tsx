import {
	type KeyboardEvent as ReactKeyboardEvent,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from 'react'
import type { Key, Language } from '../../i18n'
import { type Card, DECKS, type Deck } from './catalog'

export interface CardsDialogProps {
	/** The dialog is open while the page says so (change `unfix-cards`, design D8). */
	open: boolean
	t: (key: Key) => string
	/** The language of the document: the deck names, the card titles and the pictures follow it. */
	language: Language
	/** Called from the dialog's own `close` event, whichever way it was closed. */
	onClose: () => void
	/** Adds one card; answers false when it could not be loaded. */
	onAddCard: (deck: Deck, card: Card) => Promise<boolean>
	/** Adds the whole deck; answers false when a card could not be loaded. */
	onAddDeck: (deck: Deck) => Promise<boolean>
}

type Urls = typeof import('./urls')

/** The test id of a thumbnail: the deck and the number of the card, or `cover`. */
export function thumbId(deck: Deck, card: Card): string {
	return `card-${deck.id}-${card.number === null ? 'cover' : String(card.number).padStart(3, '0')}`
}

/**
 * The cards dialog: a native `<dialog>` opened with `showModal()` like the Help dialog (focus
 * trap, Escape, focus back to the opener, board inert), docked to the right so that the center of
 * the view stays visible and is not dimmed. One tab per deck; a thumbnail adds a card and the deck
 * button adds the whole deck; the dialog stays open until it is closed. The picture addresses come
 * from `urls.ts`, imported when the dialog first opens, so the page loads no card before then.
 */
export function CardsDialog({
	open,
	t,
	language,
	onClose,
	onAddCard,
	onAddDeck,
}: CardsDialogProps) {
	const dialog = useRef<HTMLDialogElement>(null)
	const tabs = useRef<Record<string, HTMLButtonElement | null>>({})
	const [deckId, setDeckId] = useState(DECKS[0]?.id ?? '')
	const [urls, setUrls] = useState<Urls | null>(null)
	const [failed, setFailed] = useState(false)

	useLayoutEffect(() => {
		const element = dialog.current
		if (!element) return
		if (open && !element.open) {
			setDeckId(DECKS[0]?.id ?? '')
			setFailed(false)
			element.showModal()
		} else if (!open && element.open) {
			element.close()
		}
	}, [open])

	// The table of addresses is a module of its own, loaded the first time the dialog opens.
	useEffect(() => {
		if (open && urls === null) void import('./urls').then(setUrls)
	}, [open, urls])

	useEffect(() => {
		const element = dialog.current
		if (!element) return
		const closed = () => {
			setFailed(false)
			onClose()
		}
		element.addEventListener('close', closed)
		return () => element.removeEventListener('close', closed)
	}, [onClose])

	const close = () => dialog.current?.close()
	const deck = DECKS.find((d) => d.id === deckId) ?? DECKS[0]
	const other: Language = language === 'fr' ? 'en' : 'fr'

	/** Wraps the focus at the ends of the dialog, as the Help dialog does. */
	const onDialogKey = (event: ReactKeyboardEvent<HTMLDialogElement>) => {
		if (event.key !== 'Tab') return
		const element = dialog.current
		if (!element) return
		const focusables = [
			...element.querySelectorAll<HTMLElement>('button:not([tabindex="-1"])'),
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

	/** The arrows move between the tabs, as the tab list of a dialog does. */
	const onTabKey = (event: ReactKeyboardEvent) => {
		const at = DECKS.findIndex((d) => d.id === deckId)
		const step =
			event.key === 'ArrowRight'
				? 1
				: event.key === 'ArrowLeft'
					? -1
					: event.key === 'Home'
						? 0
						: 99
		if (step === 99 && event.key !== 'End') return
		event.preventDefault()
		const next =
			event.key === 'Home'
				? 0
				: event.key === 'End'
					? DECKS.length - 1
					: (at + step + DECKS.length) % DECKS.length
		const target = DECKS[next]
		if (!target) return
		setDeckId(target.id)
		requestAnimationFrame(() => tabs.current[target.id]?.focus())
	}

	const run = async (action: () => Promise<boolean>) => {
		const ok = await action()
		setFailed(!ok)
	}

	return (
		<dialog
			ref={dialog}
			className="cards-dialog"
			data-testid="cards-dialog"
			aria-label={t('cards.title')}
			onKeyDown={onDialogKey}
		>
			<header className="cards-header">
				<h2 className="cards-title">{t('cards.title')}</h2>
				<button
					type="button"
					className="help-close"
					data-testid="cards-close"
					aria-label={t('cards.close')}
					onClick={close}
				>
					×
				</button>
			</header>
			<div className="cards-tabs" role="tablist" aria-label={t('cards.tabs')}>
				{DECKS.map((d) => (
					<button
						key={d.id}
						ref={(node) => {
							tabs.current[d.id] = node
						}}
						type="button"
						role="tab"
						id={`cards-tab-${d.id}`}
						className="help-tab"
						data-testid={`cards-tab-${d.id}`}
						title={d.names[other]}
						aria-selected={d.id === deckId}
						aria-controls="cards-panel"
						tabIndex={d.id === deckId ? 0 : -1}
						onClick={() => setDeckId(d.id)}
						onKeyDown={onTabKey}
					>
						{d.names[language]}
					</button>
				))}
			</div>
			<div
				role="tabpanel"
				id="cards-panel"
				className="cards-panel"
				data-testid="cards-panel"
				aria-labelledby={`cards-tab-${deckId}`}
			>
				<div className="cards-grid">
					{deck?.cards.map((card) => {
						const title = card.titles[language]
						return (
							<button
								key={card.file}
								type="button"
								className="cards-thumb"
								data-testid={thumbId(deck, card)}
								aria-label={title}
								title={title}
								onClick={() => void run(() => onAddCard(deck, card))}
							>
								{urls && (
									<img
										src={urls.cardUrl(deck.id, card, language)}
										alt=""
										width={740}
										height={740}
										loading="lazy"
										draggable={false}
									/>
								)}
							</button>
						)
					})}
				</div>
			</div>
			<footer className="cards-footer">
				{failed && (
					<p className="cards-message" role="status" data-testid="cards-message">
						{t('error.cardUnavailable')}
					</p>
				)}
				<button
					type="button"
					className="cards-deck-button"
					data-testid="cards-add-deck"
					onClick={() => deck && void run(() => onAddDeck(deck))}
				>
					{t('cards.addDeck')}
				</button>
			</footer>
		</dialog>
	)
}
