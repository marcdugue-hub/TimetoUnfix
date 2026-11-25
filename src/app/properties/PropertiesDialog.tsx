import { Editor } from '@tiptap/core'
import {
	type KeyboardEvent as ReactKeyboardEvent,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from 'react'
import type {
	DocumentColor,
	DocumentProperties,
	FrameRatio,
	TextFamily,
	TextSizes,
} from '../../core-pkg/board'
import { type Key, LANGUAGES, type Language } from '../../i18n'
import { fromDoc, toDoc } from '../text/convert'
import { textExtensions } from '../text/extensions'
import { FormattingRow } from '../text/FormattingRow'
import type { TextCodec } from '../text/layout'
import { colorsOf, DocumentColorsSection, draftsOf, type SlotDraft } from './DocumentColorsSection'
import { TextSizesSection } from './TextSizesSection'
import { TEXT_FAMILIES } from './text-sizes'

export interface PropertiesDialogProps {
	/** The dialog is open while the page says so (spec `document-properties`, design D4). */
	open: boolean
	/** The properties of the document when the dialog opened: the values of its three fields. */
	values: DocumentProperties
	/** The codec of the core that reads and writes the format of the description (design D3). */
	textCodec: TextCodec
	/** The language of the window: what the selector shows when the dialog opens (design D3). */
	language: Language
	/** The frame ratio of the document: what the Frame ratio selector shows at opening (frames). */
	frameRatio: FrameRatio
	/** The document colours of the document when the dialog opened (change `document-colors`). */
	documentColors: readonly DocumentColor[]
	/** The text sizes of the document when the dialog opened (change `text-size-defaults`). */
	textSizes: TextSizes
	/** The placeholder of each row of the Text sizes section: the size of its family with none. */
	textSizeReferences: Readonly<Record<TextFamily, number>>
	t: (key: Key) => string
	/** Apply: the page writes the three fields as one input and closes the dialog. */
	onApply: (properties: {
		title?: string
		author?: string
		description?: string
		/** Only when the selector differs from the language it showed at opening (design D3). */
		language?: Language
		/** Only when the selector differs from the ratio it showed at opening (frames, D11). */
		frameRatio?: FrameRatio
		/** Only when the six slots differ from those the dialog opened with (document-colors, D4). */
		documentColors?: DocumentColor[]
		/** Only when a row differs from the size it showed at opening (text-size-defaults, D9). */
		textSizes?: TextSizes
	}) => void
	/** Called from the dialog's own `close` event, whichever way it was closed. */
	onClose: () => void
}

/** The two frame ratios, written the same in both languages (spec `document-properties`). */
const FRAME_RATIOS: readonly FrameRatio[] = ['16:9', '4:3']

/** The controls of the dialog, in the tab order of the reading order (design D4). */
const FOCUSABLE = 'input, select, button, [contenteditable="true"]'

/**
 * The Properties dialog: a native `<dialog>` opened with `showModal()`, built like the Help
 * dialog (spec `document-properties`, design D4): the board takes no pointer event and no key
 * while it is open, the element contains the focus and handles Escape itself. It holds the
 * title and the author, single-line texts, and the description, a rich text of the format of
 * `rich-text` with the formatting row of a text and no shape sub-menu (design D5). Nothing here
 * reaches the board, the history or the file: Apply is the only write.
 */
export function PropertiesDialog({
	open,
	values,
	textCodec,
	language,
	frameRatio,
	documentColors,
	textSizes,
	textSizeReferences,
	t,
	onApply,
	onClose,
}: PropertiesDialogProps) {
	const dialog = useRef<HTMLDialogElement>(null)
	const host = useRef<HTMLDivElement>(null)
	const titleField = useRef<HTMLInputElement>(null)
	const [title, setTitle] = useState('')
	const [author, setAuthor] = useState('')
	const [chosenLanguage, setChosenLanguage] = useState<Language>(language)
	// The language shown at opening: Apply writes a language only when the selector moved away from it.
	const openedLanguage = useRef<Language>(language)
	const [chosenRatio, setChosenRatio] = useState<FrameRatio>(frameRatio)
	// The ratio shown at opening: Apply writes a ratio only when the selector moved away from it.
	const openedRatio = useRef<FrameRatio>(frameRatio)
	const [drafts, setDrafts] = useState<SlotDraft[]>(() => draftsOf(documentColors))
	// The slots shown at opening: Apply writes the colours only when they moved away from them.
	const openedColors = useRef<DocumentColor[]>([])
	const openedDrafts = useRef<SlotDraft[]>([])
	const [sizes, setSizes] = useState<TextSizes>(() => onlySizes(textSizes))
	// The sizes shown at opening: Apply writes the sizes only when a row moved away from them.
	const openedSizes = useRef<TextSizes>({})
	const [editor, setEditor] = useState<Editor | null>(null)
	const initialDescription = values.description ?? ''
	// The name of the description field, read when the dialog opens: the language cannot change
	// while the dialog is on screen, and the editor must not be rebuilt on every render.
	const descriptionLabel = useRef('')
	descriptionLabel.current = t('properties.description')

	// The page owns the open state; the element follows it. The fields start again from the
	// properties of the document every time it opens, and the first field takes the focus.
	useLayoutEffect(() => {
		const element = dialog.current
		if (!element) return
		if (open && !element.open) {
			setTitle(values.title ?? '')
			setAuthor(values.author ?? '')
			setChosenLanguage(language)
			openedLanguage.current = language
			setChosenRatio(frameRatio)
			openedRatio.current = frameRatio
			setDrafts(draftsOf(documentColors))
			openedDrafts.current = draftsOf(documentColors)
			openedColors.current = colorsOf(openedDrafts.current)
			setSizes(onlySizes(textSizes))
			openedSizes.current = onlySizes(textSizes)
			element.showModal()
			titleField.current?.focus()
		} else if (!open && element.open) {
			element.close()
		}
	}, [open, values, language, frameRatio, documentColors, textSizes])

	// The state is cleared from the element's own event only, so that Escape, Cancel and Apply
	// cannot disagree.
	useEffect(() => {
		const element = dialog.current
		if (!element) return
		const closed = () => onClose()
		element.addEventListener('close', closed)
		return () => element.removeEventListener('close', closed)
	}, [onClose])

	// The description is the text editor of the application (design D5): the same extensions, the
	// same stored format, the same codec as an open text. It is created when the dialog opens and
	// destroyed when it closes.
	useEffect(() => {
		if (!open) return
		const element = host.current
		if (!element) return
		const instance = new Editor({
			element,
			extensions: textExtensions('left', { codec: textCodec }),
			content: toDoc(textCodec.read(initialDescription), 'left'),
			editorProps: {
				attributes: {
					class: 'rich-text',
					'data-testid': 'properties-description',
					'aria-label': descriptionLabel.current,
				},
			},
		})
		setEditor(instance)
		return () => {
			setEditor(null)
			instance.destroy()
		}
	}, [open, textCodec, initialDescription])

	const close = () => dialog.current?.close()

	/**
	 * Wraps the focus at the ends of the dialog (the Help dialog's rule): Chromium leaves the
	 * element for the body when the last control is the contenteditable panel. Escape closes the
	 * dialog here too: the editor of the description prevents the default action of Escape (its
	 * own key handling), which would keep a native dialog open. The close event is still the one
	 * that clears the state, and the link field keeps Escape for itself (it stops propagation).
	 */
	const onDialogKey = (event: ReactKeyboardEvent<HTMLDialogElement>) => {
		if (event.key === 'Escape') {
			event.preventDefault()
			// The dialog closes before the window handlers of the board run: the key must not
			// reach them, or Escape would also disarm the tool of the board behind the dialog.
			event.stopPropagation()
			close()
			return
		}
		if (event.key !== 'Tab') return
		const element = dialog.current
		if (!element) return
		const focusables = [...element.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
			(node) => node.getClientRects().length > 0 && !node.hasAttribute('disabled'),
		)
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

	/**
	 * Apply: the title and the author lose their surrounding spaces, and a description whose
	 * stored string is empty is absent (design D5). The description keeps the canonical string
	 * the core writes, character for character, so a text read from a file travels back unchanged.
	 */
	const apply = () => {
		const description = editor ? textCodec.write(fromDoc(editor.getJSON())) : ''
		const trimmed = description.trim()
		const colors = colorsOf(drafts, openedDrafts.current)
		onApply({
			title: title.trim() === '' ? undefined : title.trim(),
			author: author.trim() === '' ? undefined : author.trim(),
			description: trimmed === '' ? undefined : description,
			language: chosenLanguage === openedLanguage.current ? undefined : chosenLanguage,
			frameRatio: chosenRatio === openedRatio.current ? undefined : chosenRatio,
			documentColors:
				JSON.stringify(colors) === JSON.stringify(openedColors.current) ? undefined : colors,
			textSizes: sameSizes(sizes, openedSizes.current) ? undefined : sizes,
		})
		close()
	}

	return (
		<dialog
			ref={dialog}
			className="properties-dialog"
			data-testid="properties-dialog"
			aria-label={t('properties.dialog')}
			onKeyDown={onDialogKey}
		>
			<header className="properties-header">
				<h2 className="properties-heading">{t('properties.dialog')}</h2>
			</header>
			<div className="properties-body">
				<label className="properties-field">
					<span className="properties-label">{t('properties.title')}</span>
					<input
						ref={titleField}
						className="properties-input"
						data-testid="properties-title"
						value={title}
						onChange={(event) => setTitle(event.target.value)}
					/>
				</label>
				<label className="properties-field">
					<span className="properties-label">{t('properties.author')}</span>
					<input
						className="properties-input"
						data-testid="properties-author"
						value={author}
						onChange={(event) => setAuthor(event.target.value)}
					/>
				</label>
				<label className="properties-field">
					<span className="properties-label">{t('properties.language')}</span>
					<select
						className="properties-input"
						data-testid="properties-language"
						value={chosenLanguage}
						onChange={(event) => setChosenLanguage(event.target.value as Language)}
					>
						{LANGUAGES.map((entry) => (
							<option key={entry.code} value={entry.code}>
								{entry.name}
							</option>
						))}
					</select>
				</label>
				<div className="properties-field">
					<span className="properties-label">{t('properties.description')}</span>
					{editor && (
						<div
							role="toolbar"
							className="properties-toolbar"
							data-testid="properties-toolbar"
							aria-label={t('text.toolbar')}
						>
							<FormattingRow
								editor={editor}
								t={t}
								idPrefix="properties"
								linkAddress={textCodec.linkAddress}
							/>
						</div>
					)}
					<div ref={host} className="properties-description" />
				</div>
				<section
					className="properties-section"
					data-testid="properties-presentation"
					aria-labelledby="properties-presentation-heading"
				>
					<h3 id="properties-presentation-heading" className="properties-subheading">
						{t('properties.presentation')}
					</h3>
					<label className="properties-field">
						<span className="properties-label">{t('properties.frameRatio')}</span>
						<select
							className="properties-input"
							data-testid="properties-frame-ratio"
							value={chosenRatio}
							onChange={(event) => setChosenRatio(event.target.value as FrameRatio)}
						>
							{FRAME_RATIOS.map((ratio) => (
								<option key={ratio} value={ratio}>
									{ratio}
								</option>
							))}
						</select>
					</label>
				</section>
				<DocumentColorsSection
					drafts={drafts}
					t={t}
					onChange={(slot, draft) =>
						setDrafts((was) => was.map((d, i) => (i === slot - 1 ? draft : d)))
					}
				/>
				{/* Drawn only while the dialog is open: its eleven controls carry the test ids of the
				    control of the toolbars, which must stay the only ones on the page otherwise. */}
				{open && (
					<TextSizesSection
						sizes={sizes}
						references={textSizeReferences}
						t={t}
						onChange={(family, size) => setSizes((was) => onlySizes({ ...was, [family]: size }))}
					/>
				)}
			</div>
			<div className="properties-actions">
				<button
					type="button"
					className="properties-action properties-apply"
					data-testid="properties-apply"
					onClick={apply}
				>
					{t('properties.apply')}
				</button>
				<button
					type="button"
					className="properties-action"
					data-testid="properties-cancel"
					onClick={close}
				>
					{t('properties.cancel')}
				</button>
			</div>
		</dialog>
	)
}

/** The sizes of the families that have one, with no empty member. */
function onlySizes(sizes: TextSizes): TextSizes {
	const kept: TextSizes = {}
	for (const family of TEXT_FAMILIES) {
		const size = sizes[family]
		if (size != null) kept[family] = size
	}
	return kept
}

/** True when two sets of sizes give every family the same size. */
function sameSizes(a: TextSizes, b: TextSizes): boolean {
	return TEXT_FAMILIES.every((family) => (a[family] ?? undefined) === (b[family] ?? undefined))
}
