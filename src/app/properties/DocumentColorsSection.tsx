import type { DocumentColor } from '../../core-pkg/board'
import type { Key } from '../../i18n'
import { parseHex } from './hex'

/** The number of slots of the document colours (spec `document-properties`). */
export const SLOT_COUNT = 6

/** One slot as the dialog edits it: the text of its hex field and of its name field. */
export interface SlotDraft {
	hex: string
	name: string
}

/** The six slots of the dialog for the document colours a document holds, the empty ones blank. */
export function draftsOf(colors: readonly DocumentColor[]): SlotDraft[] {
	return Array.from({ length: SLOT_COUNT }, (_, i) => {
		const color = colors.find((c) => c.slot === i + 1)
		return { hex: color?.hex ?? '', name: color?.name ?? '' }
	})
}

/**
 * The document colours the six slots of the dialog hold (change `document-colors`): a slot whose
 * hex field is empty is empty and loses its name.
 */
export function colorsOf(drafts: readonly SlotDraft[]): DocumentColor[] {
	const colors: DocumentColor[] = []
	drafts.forEach((draft, i) => {
		const value = parseHex(draft.hex)
		if (!value) return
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
				const shown = parseHex(draft.hex) || ''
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
							onChange={(event) => onChange(n, { ...draft, hex: event.target.value.toLowerCase() })}
						/>
						<input
							className="properties-input properties-color-hex"
							data-testid={`properties-color-hex-${n}`}
							aria-label={named('properties.colorHex', n)}
							placeholder="#rrggbb"
							spellCheck={false}
							value={draft.hex}
							onChange={(event) => onChange(n, { ...draft, hex: event.target.value })}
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
							onClick={() => onChange(n, { hex: '', name: '' })}
						>
							<span aria-hidden="true">×</span>
						</button>
					</div>
				)
			})}
		</section>
	)
}
