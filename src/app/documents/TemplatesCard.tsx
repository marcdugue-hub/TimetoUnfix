import { useCallback, useEffect, useState } from 'react'
import type { Key } from '../../i18n'
import type { Refused } from '../collab/documents'
import type { PersonalTemplate } from '../collab/templates'
import { MoreMenu } from './MoreMenu'
import { templateMenuGroups } from './rowMenu'

/** The calls of the card Templates, bound to the session's CSRF token by the wiring. */
export interface TemplatesCalls {
	read: () => Promise<{ templates: PersonalTemplate[] } | Refused>
}

interface Props {
	t: (key: Key) => string
	calls: TemplatesCalls
	/** The address of the template editor of the template `id`. */
	templateAddress: (id: string) => string
	/** The dates of the rows, in the browser's language. */
	date: Intl.DateTimeFormat
}

/**
 * The card Templates of the documents page (change `personal-page-templates`, design D12): the
 * personal templates of the owner, the most recently changed first, each a link to the template
 * editor with its date and its More menu. Its calls are props: it makes no network call.
 */
export function TemplatesCard({ t, calls, templateAddress, date }: Props) {
	const [templates, setTemplates] = useState<PersonalTemplate[] | null>(null)
	/** The template whose More menu is open: at most one. */
	const [openMenu, setOpenMenu] = useState<string | null>(null)

	const reload = useCallback(async () => {
		const answer = await calls.read()
		if (!('refused' in answer)) setTemplates(answer.templates)
	}, [calls])

	useEffect(() => {
		void reload()
	}, [reload])

	/** The title shown for `entry`: its own, or "Untitled template". */
	const shown = (entry: PersonalTemplate) => entry.title || t('templates.untitled')

	return (
		<section className="documents-section" aria-label={t('templates.card')}>
			<h2>{t('templates.card')}</h2>
			{templates !== null && templates.length === 0 && (
				<p className="documents-empty">{t('templates.empty')}</p>
			)}
			<ul>
				{(templates ?? []).map((entry) => (
					<li key={entry.id} className="documents-row">
						<a data-testid="template-title" href={templateAddress(entry.id)}>
							{shown(entry)}
						</a>
						<span className="documents-date">{date.format(new Date(entry.updated))}</span>
						<MoreMenu
							t={t}
							title={shown(entry)}
							groups={templateMenuGroups()}
							open={openMenu === entry.id}
							onOpenChange={(open) => setOpenMenu(open ? entry.id : null)}
							onChoose={() => undefined}
							buttonRef={() => undefined}
						/>
					</li>
				))}
			</ul>
		</section>
	)
}
