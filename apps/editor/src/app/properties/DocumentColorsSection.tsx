import type { DocumentColor } from '../../core-pkg/board'
import type { Key } from '../../i18n'
import { parseHex } from './hex'

/** The number of slots of the document colours (spec `document-properties`). */
export const SLOT_COUNT = 6

/**
 * One slot as the dialog edits it: the text of its hex field and of its name field, the last valid
 * colour its swatch shows (`''` for an empty slot), and whether the hex field was left invalid
 * (design D5).
 */
export interface SlotDraft {
	hex: string
	name: string
	shown: string
	invalid: boolean
}

/** The draft after the hex field changed: the swatch follows a valid hex, an invalid one keeps it. */
function withHex(draft: SlotDraft, hex: string): SlotDraft {
	const value = parseHex(hex)
	return value === null ? { ...draft, hex } : { ...draft, hex, shown: value, invalid: false }
}

/** The six slots of the dialog for the document colours a document holds, the empty ones blank. */
export function draftsOf(colors: readonly DocumentColor[]): SlotDraft[] {
	return Array.from({ length: SLOT_COUNT }, (_, i) => {
		const color = colors.find((c) => c.slot === i + 1)
		const hex = color?.hex ?? ''
		return { hex, name: color?.name ?? '', shown: hex, invalid: false }
	})
}

/**
 * The document colours the six slots of the dialog hold (change `document-colors`, design D5): a
 * slot whose hex field is empty is empty and loses its name; a slot whose hex field cannot be read
 * keeps the colour and the name it held at opening (`opened`), so an invalid hex is never written.
 */
export function colorsOf(
	drafts: readonly SlotDraft[],
	opened: readonly SlotDraft[] = drafts,
): DocumentColor[] {
	const colors: DocumentColor[] = []
	drafts.forEach((edited, i) => {
		const draft = parseHex(edited.hex) === null ? opened[i] : edited
		const value = draft ? parseHex(draft.hex) : null
		if (!draft || !value) return
		const name = draft.name.trim()
		colors.push(name === '' ? { slot: i + 1, hex: value } : { slot: i + 1, hex: value, name })
	})
	return colors
}

interface Props {
	drafts: readonly SlotDraft[]
	t: (key: Key) => string
	onChange: (slot: number, draft: SlotDraft) => void
}

/**
 * The Document colors section of the Properties dialog (spec `document-properties`, change
 * `document-colors`): six rows of a swatch that opens the colour chooser of the system (a native
 * `<input type="color">`, design D6), a hex field, a name field and a clear button. It writes
 * nothing: the dialog reads the drafts on Apply.
 */
export function DocumentColorsSection({ drafts, t, onChange }: Props) {
	const named = (key: Key, n: number) => t(key).replace('{n}', String(n))
	return (
		<section
			className="properties-section"
			data-testid="properties-document-colors"
			aria-labelledby="properties-document-colors-heading"
		>
			<h3 id="properties-document-colors-heading" className="properties-subheading">
				{t('properties.documentColors')}
			</h3>
			{drafts.map((draft, i) => {
				const n = i + 1
				const shown = draft.shown
				const message = `properties-color-message-${n}`
				return (
					<div key={n} className="properties-color-row">
						<span className="properties-color-number" aria-hidden="true">
							{n}
						</span>
						<input
							type="color"
							className={`properties-color-swatch${shown === '' ? ' properties-color-empty' : ''}`}
							data-testid={`properties-color-${n}`}
							data-color={shown}
							aria-label={named('properties.colorChoose', n)}
							value={shown === '' ? '#000000' : shown}
							onChange={(event) => onChange(n, withHex(draft, event.target.value.toLowerCase()))}
						/>
						<input
							className="properties-input properties-color-hex"
							data-testid={`properties-color-hex-${n}`}
							aria-label={named('properties.colorHex', n)}
							placeholder="#rrggbb"
							spellCheck={false}
							value={draft.hex}
							aria-invalid={draft.invalid || undefined}
							aria-describedby={draft.invalid ? message : undefined}
							onChange={(event) => onChange(n, withHex(draft, event.target.value))}
							// Checked when the field is left: an invalid hex is marked and explained.
							onBlur={() => onChange(n, { ...draft, invalid: parseHex(draft.hex) === null })}
						/>
						<input
							className="properties-input properties-color-name"
							data-testid={`properties-color-name-${n}`}
							aria-label={named('properties.colorName', n)}
							value={draft.name}
							onChange={(event) => onChange(n, { ...draft, name: event.target.value })}
						/>
						<button
							type="button"
							className="properties-action properties-color-clear"
							data-testid={`properties-color-clear-${n}`}
							aria-label={named('properties.colorClear', n)}
							onClick={() => onChange(n, { hex: '', name: '', shown: '', invalid: false })}
						>
							<span aria-hidden="true">×</span>
						</button>
						{draft.invalid && (
							<p id={message} className="properties-color-message" data-testid={message}>
								{t('properties.colorInvalid')}
							</p>
						)}
					</div>
				)
			})}
		</section>
	)
}
