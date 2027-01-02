import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Key } from '../../i18n'
import type { TemplateEntry, TemplateSections } from '../templates/TemplatesMenu'

/**
 * The dialog New board from template of the documents page (change `insert-page-template`, design
 * D7): a native `<dialog>` opened with `showModal()`, in the tokens of the other dialogs of the
 * page, listing "Server templates" and "My templates" as the Templates menu does; each entry is a
 * button named by its title. Escape and Close close it and change nothing, and the focus returns
 * to its button. Its calls are props: it makes no network call.
 */
export function NewFromTemplateDialog({
	t,
	load,
	onChoose,
	refusal,
	onCopy,
	notice,
	onClose,
}: {
	t: (key: Key) => string
	/** Reads both lists, when the dialog opens. */
	load: () => Promise<TemplateSections>
	/** Makes a new board of the template `id` of the section `source`. */
	onChoose: (source: 'server' | 'mine', id: string) => void
	/** The message of a refused creation, if one is to be shown. */
	refusal: string | null
	/** Copies the server template `id` to the owner's templates (design D7). */
	onCopy: (id: string) => void
	/** The message of the last copy, in a polite live region. */
	notice: string | null
	/** The dialog closed (Close or Escape). */
	onClose: () => void
}) {
	const dialog = useRef<HTMLDialogElement>(null)
	const [sections, setSections] = useState<TemplateSections | null>(null)

	useLayoutEffect(() => {
		const element = dialog.current
		if (element && !element.open) element.showModal()
	}, [])

	useEffect(() => {
		const element = dialog.current
		if (!element) return
		element.addEventListener('close', onClose)
		return () => element.removeEventListener('close', onClose)
	}, [onClose])

	useEffect(() => {
		let live = true
		void load().then((read) => {
			if (live) setSections(read)
		})
		return () => {
			live = false
		}
	}, [load])

	const section = (source: 'server' | 'mine', label: Key, entries: TemplateEntry[]) => (
		<section className="from-template-section" aria-labelledby={`from-template-${source}`}>
			<h3 id={`from-template-${source}`}>{t(label)}</h3>
			{entries.length === 0 ? (
				<p className="from-template-none">{t('templates.none')}</p>
			) : (
				<ul className="from-template-list">
					{entries.map((entry) => (
						<li key={entry.id} className="from-template-row">
							<button
								type="button"
								className="documents-button"
								onClick={() => onChoose(source, entry.id)}
							>
								{entry.name}
							</button>
							{source === 'server' && (
								<button type="button" className="documents-button" onClick={() => onCopy(entry.id)}>
									{t('documents.copyTemplate')}
								</button>
							)}
						</li>
					))}
				</ul>
			)}
		</section>
	)

	return (
		<dialog
			ref={dialog}
			className="help-dialog account-delete-dialog from-template-dialog"
			aria-label={t('documents.fromTemplate')}
		>
			<div className="account-delete-body">
				<h2>{t('documents.fromTemplate')}</h2>
				{sections && (
					<>
						{section('server', 'templates.server', sections.server)}
						{section('mine', 'templates.mine', sections.mine)}
					</>
				)}
				<p className="from-template-notice" role="status" aria-live="polite">
					{notice}
				</p>
				{refusal && (
					<p className="documents-refusal" role="alert">
						{refusal}
					</p>
				)}
				<div className="account-delete-buttons">
					<button
						type="button"
						className="documents-button"
						onClick={() => dialog.current?.close()}
					>
						{t('documents.close')}
					</button>
				</div>
			</div>
		</dialog>
	)
}
