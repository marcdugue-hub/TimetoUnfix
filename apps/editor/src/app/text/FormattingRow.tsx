import type { Editor } from '@tiptap/core'
import {
	type CSSProperties,
	Fragment,
	type ReactNode,
	useEffect,
	useReducer,
	useState,
} from 'react'
import type { Block, VerticalAlign } from '../../core-pkg/board'
import type { Key } from '../../i18n'
import { UiIcon } from '../IconButton'
import { commonAlign, commonBlock } from './blocks'
import { controlGroup, type FormattingControl, formattingControls } from './controls'

/** Screen pixels between two controls of the row. */
const ROW: CSSProperties = { display: 'flex', alignItems: 'center', gap: 2 }

const BUTTON: CSSProperties = {
	minWidth: 28,
	height: 28,
	padding: '0 6px',
	border: '1px solid transparent',
	borderRadius: 4,
	background: 'transparent',
	cursor: 'pointer',
	font: '600 13px system-ui, sans-serif',
	color: '#1f1f1f',
}

const SEPARATOR: CSSProperties = { width: 1, height: 20, background: '#d0d0d0', margin: '0 4px' }

const FIELD: CSSProperties = {
	flex: 1,
	minWidth: 0,
	height: 26,
	padding: '0 8px',
	border: '1px solid #b0b0b0',
	borderRadius: 4,
	font: '13px system-ui, sans-serif',
}

function Lines({ align }: { align: 'left' | 'center' | 'right' }) {
	const widths = [14, 9, 12]
	return (
		<svg width="16" height="14" viewBox="0 0 16 14" aria-hidden="true" focusable="false">
			{widths.map((w, i) => {
				const x = align === 'left' ? 1 : align === 'right' ? 15 - w : (16 - w) / 2
				return <rect key={w} x={x} y={2 + i * 4} width={w} height="2" fill="currentColor" />
			})}
		</svg>
	)
}

/** The name of each vertical alignment button (spec `i18n`): its tooltip and accessible name. */
const VALIGN_LABEL: Record<VerticalAlign, Key> = {
	top: 'text.valignTop',
	middle: 'text.valignMiddle',
	bottom: 'text.valignBottom',
}

export interface FormattingRowProps {
	editor: Editor
	t: (key: Key) => string
	/**
	 * The prefix of the `data-testid` of every control: `toolbar` for the bar of an open text on
	 * the board, `properties` for the description of the document (spec `document-properties`,
	 * design D5). Two texts can be on screen at once, so the ids must not meet.
	 */
	idPrefix: string
	/** The address a link gets from what the user typed, or nothing when its scheme is refused. */
	linkAddress: (input: string) => string | undefined
	/** The controls that come before the formatting ones: the font and text colour of a shape. */
	leading?: ReactNode
	/**
	 * The vertical alignment of the open label (spec `rich-text`): the effective value and the
	 * command that gives one. Absent for a text that has none (a Post-it, a free text, a name, the
	 * description of the document): the group is then not drawn.
	 */
	verticalAlign?: { value: VerticalAlign; onChange: (value: VerticalAlign) => void }
	/**
	 * The short row of the label of a connector (spec `rich-text`, connector-label design D9):
	 * bold, italic, underline and the three alignments, no heading, no bullet and no link.
	 */
	short?: boolean
}

/**
 * The formatting row of a text, shared by the toolbar of an open text and by the description of
 * the document (spec `rich-text`, `document-properties` design D5): bold, italic, underline,
 * strikethrough, heading 1, 2 and 3, bullet list, link, and align left, center and right, with the link field
 * that the link button opens. It decides no rule of the format: every button is a command of the
 * editor. A press on a button keeps the focus and the selection in the text.
 */
export function FormattingRow({
	editor,
	t,
	idPrefix,
	linkAddress,
	leading,
	verticalAlign,
	short = false,
}: FormattingRowProps) {
	const [, refresh] = useReducer((n: number) => n + 1, 0)
	// The address being typed in the link field, or `null` when the field is closed.
	const [field, setField] = useState<string | null>(null)
	const [refused, setRefused] = useState(false)

	const closeField = () => {
		setField(null)
		setRefused(false)
		// The selection of the text is the editor's own: giving it the focus back shows it again.
		editor.view.focus()
	}

	const confirmLink = () => {
		const typed = (field ?? '').trim()
		if (typed === '') {
			editor.chain().unsetLink().run()
			closeField()
			return
		}
		const href = linkAddress(typed)
		if (!href) {
			setRefused(true)
			return
		}
		editor.chain().setLink({ href }).run()
		closeField()
	}

	// The state of the buttons follows the editor: the caret, the selection and the stored marks.
	useEffect(() => {
		editor.on('transaction', refresh)
		return () => {
			editor.off('transaction', refresh)
		}
	}, [editor])

	const block: Block | null = commonBlock(editor.state)
	const align = commonAlign(editor.state)
	const selected = !editor.state.selection.empty

	const keepSelection = (e: { preventDefault(): void }) => e.preventDefault()
	const item = (
		name: string,
		label: Key,
		content: ReactNode,
		run: () => void,
		pressed: boolean,
		disabled = false,
		testId = `${idPrefix}-${name}`,
	) => (
		<button
			key={name}
			type="button"
			data-testid={testId}
			title={t(label)}
			aria-label={t(label)}
			aria-pressed={pressed}
			disabled={disabled}
			onMouseDown={keepSelection}
			onClick={run}
			style={{
				...BUTTON,
				background: pressed ? '#dbe8fb' : 'transparent',
				borderColor: pressed ? '#2f80ed' : 'transparent',
				opacity: disabled ? 0.4 : 1,
			}}
		>
			{content}
		</button>
	)

	// Each control of the row, by its name (connector-label, design D9: the row lists them).
	const button = (control: FormattingControl): ReactNode => {
		switch (control) {
			case 'bold':
				return item(
					'bold',
					'text.bold',
					<b>B</b>,
					() => editor.chain().toggleBold().run(),
					editor.isActive('bold'),
				)
			case 'italic':
				return item(
					'italic',
					'text.italic',
					<i>I</i>,
					() => editor.chain().toggleItalic().run(),
					editor.isActive('italic'),
				)
			case 'underline':
				return item(
					'underline',
					'text.underline',
					<u>U</u>,
					() => editor.chain().toggleUnderline().run(),
					editor.isActive('underline'),
				)
			case 'strike':
				return item(
					'strike',
					'text.strike',
					<UiIcon name="ui-text-strike" size={16} />,
					() => editor.chain().toggleStrike().run(),
					editor.isActive('strike'),
				)
			case 'h1':
			case 'h2':
			case 'h3':
				return item(
					control,
					`text.${control}`,
					control.toUpperCase(),
					() => editor.commands.setBlock(control),
					block === control,
				)
			case 'bullet':
				return item(
					'bullet',
					'text.bullet',
					'•',
					() => editor.commands.setBlock('bullet'),
					block === 'bullet',
				)
			case 'link':
				return item(
					'link',
					'text.link',
					'↗',
					() => {
						setRefused(false)
						setField(String(editor.getAttributes('link').href ?? ''))
					},
					editor.isActive('link'),
					!selected,
				)
			case 'left':
				return item(
					'left',
					'text.alignLeft',
					<Lines align="left" />,
					() => editor.chain().setTextAlign('left').run(),
					align === 'left',
				)
			case 'center':
				return item(
					'center',
					'text.alignCenter',
					<Lines align="center" />,
					() => editor.chain().setTextAlign('center').run(),
					align === 'center',
				)
			case 'right':
				return item(
					'right',
					'text.alignRight',
					<Lines align="right" />,
					() => editor.chain().setTextAlign('right').run(),
					align === 'right',
				)
		}
	}

	return (
		<div className="formatting-row" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
			<div style={ROW}>
				{leading}
				{leading !== undefined && <span style={SEPARATOR} />}
				{formattingControls(short).map((control, i, all) => {
					const previous = all[i - 1]
					const separate =
						previous !== undefined && controlGroup(previous) !== controlGroup(control)
					return (
						<Fragment key={control}>
							{separate && <span style={SEPARATOR} />}
							{button(control)}
						</Fragment>
					)
				})}
				{verticalAlign && (
					<>
						<span style={SEPARATOR} />
						{/* biome-ignore lint/a11y/useSemanticElements: a fieldset would draw a border and a legend; the spec asks for the role of a group on a row of buttons */}
						<div role="group" aria-label={t('text.valign')} data-testid="text-valign" style={ROW}>
							{(['top', 'middle', 'bottom'] as const).map((value) =>
								item(
									`valign-${value}`,
									VALIGN_LABEL[value],
									<UiIcon name={`ui-text-valign-${value}`} size={16} />,
									() => verticalAlign.onChange(value),
									verticalAlign.value === value,
									false,
									`text-valign-${value}`,
								),
							)}
						</div>
					</>
				)}
			</div>
			{field !== null && (
				<div style={ROW}>
					<input
						data-testid={`${idPrefix}-link-input`}
						data-text-field=""
						aria-label={t('text.linkAddress')}
						aria-invalid={refused}
						placeholder="https://"
						value={field}
						ref={(input) => input?.focus()}
						onChange={(e) => {
							setField(e.target.value)
							setRefused(false)
						}}
						onKeyDown={(e) => {
							// Enter applies the address and Escape closes the field: neither reaches the text.
							if (e.key === 'Enter') {
								e.preventDefault()
								e.stopPropagation()
								confirmLink()
							} else if (e.key === 'Escape') {
								e.preventDefault()
								e.stopPropagation()
								closeField()
							}
						}}
						style={{ ...FIELD, borderColor: refused ? '#c0392b' : '#b0b0b0' }}
					/>
				</div>
			)}
		</div>
	)
}
