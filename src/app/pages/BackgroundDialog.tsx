import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { DocumentColor, PageInfo } from '../../core-pkg/board'
import type { Key } from '../../i18n'
import { ColorDisc } from '../ColorPalette'
import { type ColorSwatch, LIGHT_COLORS, NEUTRALS } from '../colors'
import { IconButton } from '../IconButton'
import { parseHex } from '../properties/hex'

/** The background of a page that holds none: the board grey (V1). */
const DEFAULT_BACKGROUND = '#f2f2f2'

/** One choice of the dialog: a slot of the document colors, a hex, or the default. */
export type BackgroundChoice = { slot: number } | { color: string } | 'default'

interface Props {
	t: (key: Key) => string
	/** The page whose background the dialog sets, or `null` while the dialog is closed. */
	page: PageInfo | null
	/** The filled slots of the document colors, in slot order. */
	documentColors: readonly DocumentColor[]
	onChoose: (choice: BackgroundChoice) => void
	/** The dialog closed (a choice, Close or Escape). */
	onClose: () => void
}

/** The id of the message of an invalid hex, which the field names with `aria-describedby`. */
const MESSAGE_ID = 'page-background-message'

/**
 * The background dialog of a page (change `page-background`, spec `pages`, "Setting the background
 * color of a page from its menu", design D9): a native `<dialog>` opened with `showModal()`, like
 * the confirmation of a deletion, so the board is silent while it is open. It holds the Default
 * swatch, the three neutrals and the twelve light tones, the filled document colors, the free color
 * (the system color chooser and a hex field) and a Close button. One choice sends one input and
 * closes the dialog; the system chooser applies on its `change` event, once the color is confirmed.
 */
export function BackgroundDialog({ t, page, documentColors, onChoose, onClose }: Props) {
	const dialog = useRef<HTMLDialogElement>(null)
	const custom = useRef<HTMLInputElement>(null)
	const [hex, setHex] = useState('')
	const [invalid, setInvalid] = useState(false)

	const background = page?.background ?? DEFAULT_BACKGROUND
	const slot = page?.backgroundSlot ?? null
	const referenced = slot !== null && documentColors.some((c) => c.slot === slot)
	const isDefault = page !== null && page.background === undefined && !referenced
	const pressedHex = !referenced && !isDefault ? background : null

	useLayoutEffect(() => {
		const element = dialog.current
		if (!element) return
		if (page !== null && !element.open) {
			setHex(page.background ?? DEFAULT_BACKGROUND)
			setInvalid(false)
			if (custom.current) custom.current.value = page.background ?? DEFAULT_BACKGROUND
			element.showModal()
			// The focus starts on the pressed swatch, or on the hex field when no swatch is pressed.
			const pressed = element.querySelector<HTMLElement>('[aria-pressed="true"]')
			;(
				pressed ?? element.querySelector<HTMLElement>('[data-testid="page-background-hex"]')
			)?.focus()
		} else if (page === null && element.open) {
			element.close()
		}
	}, [page])

	// The state is cleared from the element's own event, so that a choice, Close and Escape agree.
	useEffect(() => {
		const element = dialog.current
		if (!element) return
		element.addEventListener('close', onClose)
		return () => element.removeEventListener('close', onClose)
	}, [onClose])

	const choose = (choice: BackgroundChoice) => {
		onChoose(choice)
		dialog.current?.close()
	}

	// The system chooser applies once a color is confirmed: its `change` event, not each `input`.
	// The owner passes a new `onChoose` on each render, so the listener follows the input, which
	// exists only while the dialog is open.
	useEffect(() => {
		const input = custom.current
		if (!input) return
		const confirmed = () => {
			const value = parseHex(input.value)
			if (value) {
				onChoose({ color: value })
				dialog.current?.close()
			}
		}
		input.addEventListener('change', confirmed)
		return () => input.removeEventListener('change', confirmed)
	}, [onChoose])

	const swatch = (s: ColorSwatch) => (
		<IconButton
			key={s.hex}
			label={t(s.nameKey)}
			testId={`color-${s.hex.slice(1)}`}
			pressed={s.hex === pressedHex}
			onClick={() => choose({ color: s.hex })}
		>
			<ColorDisc color={s.hex} size={18} />
		</IconButton>
	)

	return (
		<dialog
			ref={dialog}
			className="page-background-dialog"
			data-testid="page-background-dialog"
			aria-label={t('pages.backgroundTitle').replace('{name}', page?.name ?? '')}
			onKeyDown={(e) => {
				// Escape closes the dialog only: the page list under it stays open.
				e.stopPropagation()
				// Tab and Shift+Tab stay inside the dialog.
				if (e.key !== 'Tab') return
				const focusable = [
					...(dialog.current?.querySelectorAll<HTMLElement>('button, input') ?? []),
				]
				const first = focusable[0]
				const last = focusable[focusable.length - 1]
				if (e.shiftKey && document.activeElement === first) {
					e.preventDefault()
					last?.focus()
				} else if (!e.shiftKey && document.activeElement === last) {
					e.preventDefault()
					first?.focus()
				}
			}}
		>
			{/* The content exists only while the dialog is open, so that its swatches never meet the
			    swatches of a color picker in the page. */}
			{page !== null && (
				<>
					<h2 className="page-background-title">
						{t('pages.backgroundTitle').replace('{name}', page?.name ?? '')}
					</h2>
					<div className="page-background-default-row">
						<IconButton
							label={t('pages.backgroundDefault')}
							testId="page-background-default"
							pressed={isDefault}
							onClick={() => choose('default')}
						>
							<ColorDisc color={DEFAULT_BACKGROUND} size={18} />
						</IconButton>
					</div>
					<div className="page-background-grid">{NEUTRALS.map(swatch)}</div>
					<div className="page-background-grid">{LIGHT_COLORS.map(swatch)}</div>
					{documentColors.length > 0 && (
						// biome-ignore lint/a11y/useSemanticElements: a row of the grid like the rows above it, as in the color pickers
						<div
							role="group"
							aria-label={t('color.documentColors')}
							className="page-background-grid"
						>
							{documentColors.map((c) => (
								<IconButton
									key={c.slot}
									label={c.name || c.hex}
									testId={`doc-color-${c.slot}`}
									pressed={referenced && c.slot === slot}
									onClick={() => choose({ slot: c.slot })}
								>
									<ColorDisc color={c.hex} size={18} />
								</IconButton>
							))}
						</div>
					)}
					<div className="page-background-free">
						<input
							ref={custom}
							type="color"
							className="page-background-custom"
							data-testid="page-background-custom"
							aria-label={t('pages.backgroundCustom')}
							title={t('pages.backgroundCustom')}
						/>
						<input
							type="text"
							className="page-background-hex"
							data-testid="page-background-hex"
							aria-label={t('pages.backgroundHex')}
							aria-invalid={invalid ? true : undefined}
							aria-describedby={invalid ? MESSAGE_ID : undefined}
							spellCheck={false}
							value={hex}
							onChange={(e) => {
								setHex(e.target.value)
								setInvalid(false)
							}}
							onKeyDown={(e) => {
								if (e.key !== 'Enter') return
								e.preventDefault()
								const value = parseHex(hex)
								if (value) choose({ color: value })
								else setInvalid(true)
							}}
						/>
					</div>
					{invalid && (
						<p id={MESSAGE_ID} className="page-background-message">
							{t('properties.colorInvalid')}
						</p>
					)}
					<div className="page-background-buttons">
						<button type="button" onClick={() => dialog.current?.close()}>
							{t('pages.backgroundClose')}
						</button>
					</div>
				</>
			)}
		</dialog>
	)
}
