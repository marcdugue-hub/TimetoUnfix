import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import type { Key } from '../../i18n'

/** An entry of a section of the Templates menu: the template and the name it is listed under. */
export interface TemplateEntry {
	id: string
	name: string
}

/** The two sections of the menu, as the page read them. */
export interface TemplateSections {
	server: TemplateEntry[]
	mine: TemplateEntry[]
}

interface Props {
	t: (key: Key) => string
	/** The Templates button: the menu sits under it, and the focus returns to it when it closes. */
	anchor: HTMLButtonElement | null
	/** Reads both lists, each time the menu opens (design D6, no cache). */
	load: () => Promise<TemplateSections>
	/** Closes the menu. */
	onClose: () => void
	/** Inserts the template `id` of the section `source`, after the menu closed. */
	onChoose: (source: 'server' | 'mine', id: string) => void
}

/**
 * The Templates menu of the File group (change `insert-page-template`, design D6): a `role="menu"`
 * popup under the Templates button with two labelled groups, "Server templates" and "My
 * templates", each of `menuitem` buttons or "No templates". Escape and a press outside close it and
 * the focus returns to the button. It wears the classes and tokens of the More menu of the
 * documents page, so that it follows the theme of the server.
 */
export function TemplatesMenu({ t, anchor, load, onClose, onChoose }: Props) {
	const root = useRef<HTMLDivElement>(null)
	const [sections, setSections] = useState<TemplateSections | null>(null)

	useEffect(() => {
		let live = true
		void load().then((read) => {
			if (live) setSections(read)
		})
		return () => {
			live = false
		}
	}, [load])

	const close = () => {
		onClose()
		anchor?.focus()
	}

	// The focus moves to the first item once the lists are read.
	useEffect(() => {
		if (sections) root.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
	}, [sections])

	// A press outside closes the menu without an action; the press still acts where it landed.
	useEffect(() => {
		const outside = (event: PointerEvent) => {
			if (!(event.target instanceof Node)) return
			if (root.current?.contains(event.target) || anchor?.contains(event.target)) return
			onClose()
		}
		document.addEventListener('pointerdown', outside, true)
		return () => document.removeEventListener('pointerdown', outside, true)
	}, [anchor, onClose])

	// Escape closes the menu wherever the focus is, before the board reads the key.
	useEffect(() => {
		const onEscape = (event: globalThis.KeyboardEvent) => {
			if (event.key !== 'Escape') return
			event.preventDefault()
			event.stopPropagation()
			onClose()
			anchor?.focus()
		}
		window.addEventListener('keydown', onEscape, true)
		return () => window.removeEventListener('keydown', onEscape, true)
	}, [anchor, onClose])

	const onKeyDown = (event: KeyboardEvent) => {
		const all = [...(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
		const at = all.indexOf(document.activeElement as HTMLElement)
		switch (event.key) {
			case 'Tab':
				close()
				return
			case 'ArrowDown':
				event.preventDefault()
				all[(at + 1) % all.length]?.focus()
				return
			case 'ArrowUp':
				event.preventDefault()
				all[(at - 1 + all.length) % all.length]?.focus()
				return
		}
	}

	const box = anchor?.getBoundingClientRect()
	const section = (source: 'server' | 'mine', label: Key, entries: TemplateEntry[]) => {
		const heading = `templates-menu-${source}`
		return (
			// biome-ignore lint/a11y/useSemanticElements: a group of menu items, labelled by its heading.
			<div role="group" aria-labelledby={heading} className="templates-menu-group">
				<h2 id={heading} className="templates-menu-heading">
					{t(label)}
				</h2>
				{entries.length === 0 ? (
					<div className="templates-menu-none">{t('templates.none')}</div>
				) : (
					entries.map((entry) => (
						<button
							key={entry.id}
							type="button"
							role="menuitem"
							className="documents-menu-item"
							onClick={() => {
								onClose()
								onChoose(source, entry.id)
							}}
						>
							{entry.name}
						</button>
					))
				)}
			</div>
		)
	}

	return (
		<div
			ref={root}
			role="menu"
			aria-label={t('toolbar.templates')}
			data-testid="templates-menu"
			className="documents-menu-list templates-menu"
			style={{
				position: 'fixed',
				left: box ? box.left : 12,
				top: box ? box.bottom : 56,
				right: 'auto',
			}}
			onKeyDown={onKeyDown}
		>
			{sections && (
				<>
					{section('server', 'templates.server', sections.server)}
					{/* biome-ignore lint/a11y/useSemanticElements: an explicit role, as the items carry theirs. */}
					<div role="separator" className="documents-menu-separator" />
					{section('mine', 'templates.mine', sections.mine)}
				</>
			)}
		</div>
	)
}
