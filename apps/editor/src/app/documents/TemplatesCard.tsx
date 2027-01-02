import { useCallback, useEffect, useRef, useState } from 'react'
import type { Key } from '../../i18n'
import type { Refused } from '../collab/documents'
import type { PersonalTemplate } from '../collab/templates'
import { templateReason } from '../templates/reasons'
import { DeleteTemplateDialog } from './DeleteTemplateDialog'
import { MoreMenu } from './MoreMenu'
import { templateMenuGroups } from './rowMenu'

/** The calls of the card Templates, bound to the session's CSRF token by the wiring. */
export interface TemplatesCalls {
	read: () => Promise<{ templates: PersonalTemplate[] } | Refused>
	create: () => Promise<{ id: string } | Refused>
	rename: (id: string, title: string) => Promise<{ done: true } | Refused>
	duplicate: (id: string, title: string) => Promise<{ id: string } | Refused>
	remove: (id: string) => Promise<{ done: true } | Refused>
}

interface Props {
	t: (key: Key) => string
	calls: TemplatesCalls
	/** The address of the template editor of the template `id`. */
	templateAddress: (id: string) => string
	/** The dates of the rows, in the browser's language. */
	date: Intl.DateTimeFormat
	/** Opens the address `address` in place of the page. */
	open: (address: string) => void
}

/**
 * The card Templates of the documents page (change `personal-page-templates`, design D12): the
 * personal templates of the owner, the most recently changed first, each a link to the template
 * editor with its date and its More menu. Its calls are props: it makes no network call.
 */
export function TemplatesCard({ t, calls, templateAddress, date, open }: Props) {
	const [templates, setTemplates] = useState<PersonalTemplate[] | null>(null)
	/** The template whose More menu is open: at most one. */
	const [openMenu, setOpenMenu] = useState<string | null>(null)
	/** The message of the last refused action of the card, if any. */
	const [refusal, setRefusal] = useState<string | null>(null)
	/** The template whose title is being edited, and the title typed. */
	const [editing, setEditing] = useState<{ id: string; title: string } | null>(null)
	/** The template whose deletion is being confirmed. */
	const [deleting, setDeleting] = useState<PersonalTemplate | null>(null)
	/** The More button of each row, by template id, to give the focus back. */
	const moreButtons = useRef(new Map<string, HTMLButtonElement>())

	const reload = useCallback(async () => {
		const answer = await calls.read()
		if (!('refused' in answer)) setTemplates(answer.templates)
	}, [calls])

	useEffect(() => {
		void reload()
	}, [reload])

	/** New template: an empty template of the owner, opened in the template editor. */
	const create = async () => {
		setRefusal(null)
		const answer = await calls.create()
		if ('refused' in answer)
			return setRefusal(
				t('templates.createRefused').replace('{reason}', t(templateReason(answer.refused))),
			)
		open(templateAddress(answer.id))
	}

	/** The title shown for `entry`: its own, or "Untitled template". */
	const shown = (entry: PersonalTemplate) => entry.title || t('templates.untitled')

	const rename = async () => {
		if (editing === null) return
		const wanted = editing.title.trim()
		setEditing(null)
		if (wanted === '') return
		await calls.rename(editing.id, wanted)
		await reload()
	}

	const duplicate = async (entry: PersonalTemplate) => {
		await calls.duplicate(entry.id, t('documents.copyOf').replace('{title}', shown(entry)))
		await reload()
	}

	const remove = async (entry: PersonalTemplate) => {
		setDeleting(null)
		await calls.remove(entry.id)
		await reload()
	}

	/** Runs the action `id` of the More menu of `entry`. */
	const choose = (entry: PersonalTemplate, id: string) => {
		switch (id) {
			case 'rename':
				return setEditing({ id: entry.id, title: entry.title })
			case 'duplicate':
				return void duplicate(entry)
			case 'delete':
				return setDeleting(entry)
		}
	}

	const closeDeleting = useCallback(() => {
		setDeleting((entry) => {
			if (entry) moreButtons.current.get(entry.id)?.focus()
			return null
		})
	}, [])

	return (
		<section className="documents-section" aria-label={t('templates.card')}>
			<h2>{t('templates.card')}</h2>
			<div className="documents-card-actions">
				<button type="button" className="documents-button-primary" onClick={() => void create()}>
					{t('templates.new')}
				</button>
			</div>
			{refusal && (
				<p className="documents-refusal" role="alert">
					{refusal}
				</p>
			)}
			{templates !== null && templates.length === 0 && (
				<p className="documents-empty">{t('templates.empty')}</p>
			)}
			<ul>
				{(templates ?? []).map((entry) => (
					<li key={entry.id} className="documents-row">
						{editing?.id === entry.id ? (
							<form
								className="documents-rename"
								onSubmit={(event) => {
									event.preventDefault()
									void rename()
								}}
							>
								<input
									aria-label={t('documents.titleField')}
									value={editing.title}
									// biome-ignore lint/a11y/noAutofocus: the field opens on the user's own press
									autoFocus
									onChange={(event) => setEditing({ ...editing, title: event.target.value })}
									onKeyDown={(event) => {
										if (event.key === 'Escape') setEditing(null)
									}}
								/>
								<button type="submit">{t('documents.ok')}</button>
							</form>
						) : (
							<a data-testid="template-title" href={templateAddress(entry.id)}>
								{shown(entry)}
							</a>
						)}
						<span className="documents-date">{date.format(new Date(entry.updated))}</span>
						<MoreMenu
							t={t}
							title={shown(entry)}
							groups={templateMenuGroups()}
							open={openMenu === entry.id}
							onOpenChange={(open) => setOpenMenu(open ? entry.id : null)}
							onChoose={(id) => choose(entry, id)}
							buttonRef={(element) => {
								if (element) moreButtons.current.set(entry.id, element)
								else moreButtons.current.delete(entry.id)
							}}
						/>
					</li>
				))}
			</ul>
			{deleting && (
				<DeleteTemplateDialog
					t={t}
					title={shown(deleting)}
					onConfirm={() => void remove(deleting)}
					onClose={closeDeleting}
				/>
			)}
		</section>
	)
}
