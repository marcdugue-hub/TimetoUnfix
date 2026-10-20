import type { CSSProperties } from 'react'
import { type Key, LANGUAGES, type Language } from '../i18n'

export interface ToolbarProps {
	language: Language
	t: (key: Key) => string
	/** The kinds of the palette, in layer order, as `{ key, nameKey }`. */
	kinds: readonly { key: string; nameKey: string }[]
	/** The armed tool, if any. */
	tool: string | null
	onTool: (kind: string) => void
	onOpen: () => void
	onSave: () => void
	/** The message of a refused file, if one is to be shown. */
	alert: string | null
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

const ALERT: CSSProperties = {
	position: 'absolute',
	top: 60,
	left: 12,
	padding: '8px 12px',
	background: '#fdecea',
	color: '#611a15',
	border: '1px solid #f5c6c2',
	borderRadius: 6,
}

const PALETTE: CSSProperties = { display: 'flex', gap: 4, margin: 0, padding: 0, border: 0 }

/** The toolbar: file commands, the palette, the non-overlap switch and the language control. */
export function Toolbar({
	language,
	t,
	kinds,
	tool,
	onTool,
	onOpen,
	onSave,
	alert,
	nonOverlap,
	onNonOverlap,
	onLanguage,
}: ToolbarProps) {
	return (
		<>
			<div role="toolbar" data-testid="toolbar" style={BAR}>
				<button type="button" data-testid="open-button" onClick={onOpen}>
					{t('toolbar.open')}
				</button>
				<button type="button" data-testid="save-button" onClick={onSave}>
					{t('toolbar.save')}
				</button>
				<fieldset aria-label={t('toolbar.palette')} data-testid="palette" style={PALETTE}>
					{kinds.map((k) => (
						<button
							key={k.key}
							type="button"
							aria-pressed={tool === k.key}
							data-testid={`palette-${k.key}`}
							onClick={() => onTool(k.key)}
						>
							{t(k.nameKey as Key)}
						</button>
					))}
				</fieldset>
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
					// Switching the language keeps an open post-it open (spec i18n): this press does not leave the edit mode.
					data-text-ui=""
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
			{alert && (
				<div role="alert" data-testid="file-alert" style={ALERT}>
					{alert}
				</div>
			)}
		</>
	)
}
