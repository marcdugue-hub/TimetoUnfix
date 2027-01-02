import {
	type KeyboardEvent as ReactKeyboardEvent,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from 'react'
import type { Key } from '../../i18n'
import { useTooltip } from '../Tooltip'
import type { Choices, DialogChoices, DialogFormat } from './choices'
import { givesNoFile } from './scope'
import { checkSize, pixelSize, SCALES } from './size'

/**
 * What a confirmed export answers: written, canceled, failed, too large for the displayed page, or
 * too large on another page of an export of all pages, named (change `pages-export`, design D5).
 */
export type ExportAnswer = 'written' | 'canceled' | 'failed' | 'tooLarge' | { tooLargePage: string }

/** What an export takes from the board (spec `export`, change `frames`, design D12). */
export type ExportScope =
	| { type: 'page' }
	// The live selection of the board, or the elements given by their ids (a render, change
	// `agent-render`, which selects nothing).
	| { type: 'selection'; ids?: string[] }
	| { type: 'frame'; frameId: string }
	| { type: 'presentation' }

/** What the dialog reads from the board when it opens. */
export interface ExportInfo {
	/** The box of the whole drawing, null when the page holds no shape but frames. */
	box: { w: number; h: number } | null
	initial: Choices
	/** The box of the selection, or null when it holds no shape but frames. */
	selectionBox: { w: number; h: number } | null
	/** The frames of the page, in paint order, with their boxes. */
	frames: { id: string; name: string; box: { w: number; h: number } }[]
	/** The first selected frame, preselected by the Frame scope. */
	selectedFrame: string | null
	/** The scope it opens on: the whole drawing, or a frame from its selection bar. */
	scope: 'page' | 'frame'
	frameId: string | null
	/** How many slides the presentation holds, on every page (change `presentation-pdf`). */
	slides: number
	/** Whether the host can write a PDF: only the desktop app can (design D2, D6). */
	pdf: boolean
}

export interface ExportDialogProps {
	/** The dialog is open while the page says so (spec `export`). */
	open: boolean
	t: (key: Key) => string
	/** The choices it starts from, read when it opens: the document's, or the defaults. */
	initial: Choices
	/**
	 * The size of the box of the export in document units; the dialog shows the PNG size from it.
	 * Null for a page that holds no shape but frames: no size (change `export-empty-page`).
	 */
	box: { w: number; h: number } | null
	/** The scopes the dialog offers (change `frames`). */
	info: ExportInfo
	/**
	 * Confirm: the page builds the file and gives it to the host. Resolves when the host has
	 * written it or the user canceled its dialog; the dialog then closes. Rejects never.
	 */
	onConfirm: (
		choices: DialogChoices,
		started: Choices,
		allPages: boolean,
		scope: ExportScope,
	) => Promise<ExportAnswer>
	/** Called from the dialog's own `close` event, whichever way it was closed. */
	onClose: () => void
}

/** The controls of the dialog, in the tab order. */
const FOCUSABLE = 'input, button, select'

type DialogScope = 'page' | 'selection' | 'frame' | 'presentation'

const SCOPES: readonly { scope: DialogScope; label: Key }[] = [
	{ scope: 'page', label: 'export.scopePage' },
	{ scope: 'selection', label: 'export.scopeSelection' },
	{ scope: 'frame', label: 'export.scopeFrame' },
	{ scope: 'presentation', label: 'export.scopePresentation' },
]

const FORMATS: readonly { format: DialogFormat; label: Key }[] = [
	{ format: 'svg', label: 'export.formatSvg' },
	{ format: 'png', label: 'export.formatPng' },
	{ format: 'pdf', label: 'export.formatPdf' },
]

const SCALE_LABELS = { 1: 'export.scale1', 2: 'export.scale2', 4: 'export.scale4' } as const

/** `Size: {w} × {h} px` with its numbers in. */
const sizeText = (template: string, w: number, h: number) =>
	template.replace('{w}', String(w)).replace('{h}', String(h))

/**
 * The Export dialog (spec `export`, "The Export dialog offers the format, the scale, the
 * background and the grid"): a native `<dialog>` opened with `showModal()`, built like the Help
 * and the Properties dialogs, so the board takes no pointer event and no key while it is open. It
 * holds four choices and the two buttons. Changing a choice changes nothing but the dialog; Export
 * is the only write.
 */
export function ExportDialog({
	open,
	t,
	initial,
	box,
	info,
	onConfirm,
	onClose,
}: ExportDialogProps) {
	const dialog = useRef<HTMLDialogElement>(null)
	const [choices, setChoices] = useState<DialogChoices>(initial)
	const [busy, setBusy] = useState(false)
	// Which pages are exported, not how: never one of the choices the document records (change
	// `pages-export`, design D5), unchecked every time the dialog opens.
	const [allPages, setAllPages] = useState(false)
	// The page of an export of all pages that is too large for a PNG at the chosen scale, once the
	// user pressed Export; cleared by a change of the format, the scale or the checkbox.
	const [pageTooLarge, setPageTooLarge] = useState<string | null>(null)
	// The scope and the frame chosen: never recorded (design D12 of `frames`).
	const [scope, setScope] = useState<DialogScope>('page')
	const [frameId, setFrameId] = useState<string | null>(null)
	const started = useRef<Choices>(initial)
	const busyRef = useRef(false)
	busyRef.current = busy

	// The page owns the open state; the element follows it. The choices start again from the ones
	// the page read every time the dialog opens.
	useLayoutEffect(() => {
		const element = dialog.current
		if (!element) return
		if (open && !element.open) {
			started.current = initial
			setChoices(initial)
			setAllPages(false)
			setPageTooLarge(null)
			setBusy(false)
			setScope(info.scope)
			setFrameId(info.frameId)
			element.showModal()
		} else if (!open && element.open) {
			element.close()
		}
	}, [open, initial, info])

	useEffect(() => {
		const element = dialog.current
		if (!element) return
		const closed = () => onClose()
		// Escape does not close the dialog while the file is being built and written.
		const canceled = (event: Event) => {
			if (busyRef.current) event.preventDefault()
		}
		element.addEventListener('close', closed)
		element.addEventListener('cancel', canceled)
		return () => {
			element.removeEventListener('close', closed)
			element.removeEventListener('cancel', canceled)
		}
	}, [onClose])

	// The box of the scope gives the size of the PNG (design D12 of `frames`).
	const chosenFrame = info.frames.find((f) => f.id === frameId) ?? info.frames[0]
	const scopeBox =
		scope === 'selection'
			? (info.selectionBox ?? box)
			: scope === 'frame' && chosenFrame
				? chosenFrame.box
				: box
	const size = scopeBox ? pixelSize(scopeBox, choices.scale) : null
	const chooseScope = (next: DialogScope) => {
		setPageTooLarge(null)
		setScope(next)
		if (next !== 'page') setAllPages(false)
		if (next === 'frame' && frameId === null)
			setFrameId(info.selectedFrame ?? info.frames[0]?.id ?? null)
	}
	const tooLarge = choices.format === 'png' && size !== null && checkSize(size) === 'tooLarge'
	// The whole drawing of an empty page alone gives no file (change `export-empty-page`, D3).
	const noFile = givesNoFile({ box, scope, allPages, format: choices.format })

	const change = (patch: Partial<DialogChoices>) => {
		if (patch.format !== undefined || patch.scale !== undefined) setPageTooLarge(null)
		// A PDF exports one file of its scope: never every page (change `presentation-pdf`, D6).
		if (patch.format === 'pdf') setAllPages(false)
		// The Presentation scope is a PDF's alone: another format goes back to the whole drawing.
		if (patch.format !== undefined && patch.format !== 'pdf' && scope === 'presentation')
			setScope('page')
		setChoices((c) => ({ ...c, ...patch }))
	}
	// The PDF format is shown disabled where the host cannot print one, with a tooltip on its label
	// (a disabled input takes no pointer event).
	const pdfTip = useTooltip(t('export.pdfNeedsDesktop'))
	const close = () => dialog.current?.close()

	const confirm = async () => {
		if (busy || noFile || tooLarge || pageTooLarge !== null) return
		setBusy(true)
		const chosen: ExportScope =
			scope === 'frame' && chosenFrame
				? { type: 'frame', frameId: chosenFrame.id }
				: scope === 'selection'
					? { type: 'selection' }
					: scope === 'presentation'
						? { type: 'presentation' }
						: { type: 'page' }
		const every = allPages && scope === 'page' && choices.format !== 'pdf'
		const answer = await onConfirm(choices, started.current, every, chosen)
		busyRef.current = false
		setBusy(false)
		if (typeof answer === 'object') setPageTooLarge(answer.tooLargePage)
		else if (answer !== 'tooLarge') close()
	}

	// Wraps the focus at the ends of the dialog (the Help dialog's rule).
	const onDialogKey = (event: ReactKeyboardEvent<HTMLDialogElement>) => {
		if (event.key === 'Escape') {
			if (busy) return
			event.preventDefault()
			// The dialog closes before the window handlers of the board run.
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

	const toggle = (id: 'background' | 'grid', label: Key) => (
		<div className="export-row">
			<span className="export-label" id={`export-${id}-label`}>
				{t(label)}
			</span>
			<button
				type="button"
				role="switch"
				aria-checked={choices[id]}
				aria-labelledby={`export-${id}-label`}
				className="export-switch"
				data-testid={`export-${id}`}
				disabled={busy}
				onClick={() => change({ [id]: !choices[id] })}
			/>
		</div>
	)

	return (
		<dialog
			ref={dialog}
			className="export-dialog"
			data-testid="export-dialog"
			aria-label={t('export.title')}
			onKeyDown={onDialogKey}
		>
			<header className="export-header">
				<h2 className="export-heading">{t('export.title')}</h2>
			</header>
			<div className="export-body">
				<fieldset className="export-field" disabled={busy} data-testid="export-scope">
					<legend className="export-label">{t('export.scope')}</legend>
					<div className="export-options" role="radiogroup" aria-label={t('export.scope')}>
						{SCOPES.map(({ scope: value, label }) => (
							<label key={value} className="export-option">
								<input
									type="radio"
									name="export-scope"
									value={value}
									checked={scope === value}
									disabled={
										(value === 'selection' && info.selectionBox === null) ||
										(value === 'frame' && info.frames.length === 0) ||
										(value === 'presentation' && (choices.format !== 'pdf' || info.slides === 0))
									}
									data-testid={`export-scope-${value}`}
									onChange={() => chooseScope(value)}
								/>
								{t(label)}
							</label>
						))}
					</div>
					{scope === 'frame' && chosenFrame && (
						<label className="export-row">
							<span className="export-label">{t('export.frameChoice')}</span>
							<select
								className="export-select"
								data-testid="export-frame"
								value={chosenFrame.id}
								onChange={(event) => setFrameId(event.target.value)}
							>
								{info.frames.map((f) => (
									<option key={f.id} value={f.id}>
										{f.name}
									</option>
								))}
							</select>
						</label>
					)}
				</fieldset>
				<fieldset className="export-field" disabled={busy} data-testid="export-format">
					<legend className="export-label">{t('export.format')}</legend>
					<div className="export-options" role="radiogroup" aria-label={t('export.format')}>
						{FORMATS.map(({ format, label }) => {
							const unavailable = format === 'pdf' && !info.pdf
							return (
								<label
									key={format}
									className="export-option"
									{...(unavailable ? pdfTip.handlers : {})}
								>
									<input
										type="radio"
										name="export-format"
										value={format}
										checked={choices.format === format}
										disabled={unavailable}
										data-testid={`export-format-${format}`}
										onChange={() => change({ format })}
									/>
									{t(label)}
								</label>
							)
						})}
						{!info.pdf && pdfTip.tooltip}
					</div>
				</fieldset>
				{choices.format === 'png' && (
					<fieldset className="export-field" disabled={busy} data-testid="export-scale">
						<legend className="export-label">{t('export.scale')}</legend>
						<div className="export-options" role="radiogroup" aria-label={t('export.scale')}>
							{SCALES.map((scale) => (
								<label key={scale} className="export-option">
									<input
										type="radio"
										name="export-scale"
										value={scale}
										checked={choices.scale === scale}
										data-testid={`export-scale-${scale}`}
										onChange={() => change({ scale })}
									/>
									{t(SCALE_LABELS[scale])}
								</label>
							))}
						</div>
					</fieldset>
				)}
				{toggle('background', 'export.background')}
				{toggle('grid', 'export.grid')}
				<label className="export-row export-check">
					<span className="export-label">{t('export.allPages')}</span>
					<input
						type="checkbox"
						checked={allPages}
						data-testid="export-all-pages"
						disabled={busy || scope !== 'page' || choices.format === 'pdf'}
						onChange={(event) => {
							setPageTooLarge(null)
							setAllPages(event.target.checked)
						}}
					/>
				</label>
				{choices.format === 'png' && size && (
					<p className="export-size" data-testid="export-size">
						{sizeText(t('export.size'), size.w, size.h)}
					</p>
				)}
				{noFile && (
					<p className="export-message" role="alert" data-testid="export-empty-message">
						{t('toolbar.exportEmpty')}
					</p>
				)}
				{tooLarge && (
					<p className="export-message" role="alert" data-testid="export-message">
						{t('export.tooLarge')}
					</p>
				)}
				{!tooLarge && pageTooLarge !== null && (
					<p className="export-message" role="alert" data-testid="export-page-message">
						{t('export.tooLargePage').replace('{page}', pageTooLarge)}
					</p>
				)}
			</div>
			<div className="export-actions">
				<button
					type="button"
					className="export-action"
					data-testid="export-cancel"
					disabled={busy}
					onClick={close}
				>
					{t('export.cancel')}
				</button>
				<button
					type="button"
					className="export-action export-confirm"
					data-testid="export-confirm"
					disabled={busy || noFile || tooLarge || pageTooLarge !== null}
					onClick={() => void confirm()}
				>
					{t('export.confirm')}
				</button>
			</div>
		</dialog>
	)
}
