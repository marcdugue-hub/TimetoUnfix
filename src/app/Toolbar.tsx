import type { CSSProperties } from 'react'
import { type Key, LANGUAGES, type Language } from '../i18n'

export interface ToolbarProps {
	language: Language
	t: (key: Key) => string
	nonOverlap: boolean
	onNonOverlap: (enabled: boolean) => void
	onLanguage: (language: Language) => void
}

const BAR: CSSProperties = {
	position: 'absolute',
	top: 12,
	left: 12,
	display: 'flex',
	alignItems: 'center',
	gap: 8,
	padding: 6,
	background: '#fff',
	border: '1px solid #d0d0d0',
	borderRadius: 6,
}

const PALETTE: CSSProperties = { display: 'flex', gap: 4, margin: 0, padding: 0, border: 0 }

/** The toolbar: file commands, the palette, the non-overlap switch and the language control. */
export function Toolbar({ language, t, nonOverlap, onNonOverlap, onLanguage }: ToolbarProps) {
	return (
		<div role="toolbar" data-testid="toolbar" style={BAR}>
			<button type="button" data-testid="open-button" disabled>
				{t('toolbar.open')}
			</button>
			<button type="button" data-testid="save-button" disabled>
				{t('toolbar.save')}
			</button>
			<fieldset aria-label={t('toolbar.palette')} data-testid="palette" style={PALETTE} />
			<button
				type="button"
				role="switch"
				aria-checked={nonOverlap}
				data-testid="non-overlap-switch"
				onClick={() => onNonOverlap(!nonOverlap)}
			>
				{t('toolbar.nonOverlap')}: {nonOverlap ? t('toolbar.on') : t('toolbar.off')}
			</button>
			<select
				aria-label={t('toolbar.language')}
				data-testid="language-select"
				value={language}
				onChange={(e) => onLanguage(e.target.value === 'fr' ? 'fr' : 'en')}
			>
				{LANGUAGES.map((l) => (
					<option key={l.code} value={l.code}>
						{l.name}
					</option>
				))}
			</select>
		</div>
	)
}
