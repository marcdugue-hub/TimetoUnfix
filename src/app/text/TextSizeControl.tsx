import { type KeyboardEvent, useState } from 'react'
import type { Key } from '../../i18n'
import { IconButton, UiIcon } from '../IconButton'
import { parseTextSize, type ShownTextSize, type TextSizeGesture } from './size'

interface Props {
	/** What the control shows for the elements it acts on (`shownTextSize`). */
	shown: ShownTextSize
	t: (key: Key) => string
	onChange: (gesture: TextSizeGesture) => void
	/** The name of what the control sizes, added to the name of its field (a row of a dialog). */
	name?: string
	/**
	 * Escape drops the typing and also reaches the parent, so that a dialog closes (change
	 * `text-size-defaults`, design D9). In a toolbar it stays in the field.
	 */
	passEscape?: boolean
}

/** A press on a button keeps the focus where it is: an open text keeps its caret. */
const keepFocus = (e: { preventDefault(): void }) => e.preventDefault()

/**
 * The text size control (spec `text-style`, change `text-size`, design D6): minus, a numeric field,
 * plus and Auto, in every toolbar that offers a font or a text colour. The field keeps a draft while
 * the user types: Enter and the loss of the focus apply it, Escape drops it. Every key typed in the
 * field stays in the field. It decides no rule: a gesture goes to the gateway, which sends one
 * command, and the core makes the one history entry.
 */
export function TextSizeControl({ shown, t, onChange, name, passEscape = false }: Props) {
	const [draft, setDraft] = useState<string | null>(null)
	const current = shown.value === undefined ? '' : String(shown.value)

	const commit = () => {
		if (draft === null) return
		setDraft(null)
		const value = parseTextSize(draft)
		if (value !== undefined && value !== shown.value) onChange({ kind: 'set', value })
	}

	const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
		if (passEscape && e.key === 'Escape') {
			setDraft(null)
			return
		}
		e.stopPropagation()
		if (e.key === 'Enter') {
			e.preventDefault()
			commit()
		} else if (e.key === 'Escape') {
			e.preventDefault()
			setDraft(null)
		}
	}

	return (
		<fieldset
			data-testid="text-size"
			aria-label={t('text.size')}
			style={{
				display: 'inline-flex',
				alignItems: 'center',
				gap: 2,
				border: 0,
				margin: 0,
				padding: 0,
			}}
		>
			<IconButton
				label={t('text.sizeDown')}
				testId="text-size-minus"
				disabled={!shown.canMinus}
				onPointerDown={keepFocus}
				onMouseDown={keepFocus}
				onClick={() => onChange({ kind: 'step', delta: -1 })}
			>
				<UiIcon name="ui-text-size-down" />
			</IconButton>
			<input
				type="text"
				inputMode="numeric"
				data-testid="text-size-input"
				aria-label={name === undefined ? t('text.size') : `${name}, ${t('text.size')}`}
				value={draft ?? current}
				placeholder={shown.placeholder}
				size={3}
				style={{ width: 36, textAlign: 'center', font: 'inherit' }}
				onChange={(e) => setDraft(e.target.value)}
				onKeyDown={onKeyDown}
				onKeyUp={(e) => e.stopPropagation()}
				onBlur={commit}
			/>
			<IconButton
				label={t('text.sizeUp')}
				testId="text-size-plus"
				disabled={!shown.canPlus}
				onPointerDown={keepFocus}
				onMouseDown={keepFocus}
				onClick={() => onChange({ kind: 'step', delta: 1 })}
			>
				<UiIcon name="ui-text-size-up" />
			</IconButton>
			<IconButton
				label={t('text.sizeAuto')}
				testId="text-size-auto"
				pressed={shown.auto}
				onPointerDown={keepFocus}
				onMouseDown={keepFocus}
				onClick={() => {
					if (!shown.auto) onChange({ kind: 'auto' })
				}}
			>
				<UiIcon name="ui-text-size-auto" />
			</IconButton>
		</fieldset>
	)
}
