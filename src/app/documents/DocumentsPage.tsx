import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { type Key, translate } from '../../i18n'
import { DeleteAccountDialog } from '../account/DeleteAccountDialog'
import { screenLanguage } from '../account/language'
import { PrivacyLink } from '../account/PrivacyLink'
import { SignInScreen } from '../account/SignInScreen'
import type { Deletion, SessionInfo } from '../collab/auth'
import type { BoardEntry, BoardPage, DocumentsList, Refused, TrashEntry } from '../collab/documents'
import type { ServerLogo as Logo } from '../collab/theme'
import { ShareDialog, type ShareDialogProps } from '../share/ShareDialog'
import { templateReason } from '../templates/reasons'
import { ServerLogo } from '../theme/ServerLogo'
import { BoardPreview } from './BoardPreview'
import { DeleteFolderDialog } from './DeleteFolderDialog'
import { DocumentsAbout } from './DocumentsAbout'
import { FolderGroup } from './FolderGroup'
import { FolderNameDialog } from './FolderNameDialog'
import { type FolderLabels, folderLabel, myFolders, sharedGroups } from './folders'
import { MoreMenu } from './MoreMenu'
import { MoveToDialog } from './MoveToDialog'
import { NewFromTemplateDialog } from './NewFromTemplateDialog'
import { folderMenuGroups, rowMenuGroups } from './rowMenu'
import { matches } from './search'
import { type TemplatesCalls, TemplatesCard } from './TemplatesCard'
import { type VersionsCalls, VersionsDialog } from './VersionsDialog'

/** The calls of the documents page, bound to the session's CSRF token by the wiring. */
export interface DocumentsCalls {
	read: () => Promise<DocumentsList | Refused>
	create: () => Promise<{ name: string } | Refused>
	rename: (board: string, title: string) => Promise<{ title: string } | Refused>
	duplicate: (board: string, title: string) => Promise<{ name: string } | Refused>
	remove: (board: string) => Promise<{ done: true } | Refused>
	restore: (board: string) => Promise<{ done: true } | Refused>
	forever: (board: string) => Promise<{ done: true } | Refused>
	/** Creates a folder of the owner named `name` (change `board-folders`). */
	createFolder: (name: string) => Promise<{ id: string } | Refused>
	/** Renames the folder `id` of the owner to `name`. */
	renameFolder: (id: string, name: string) => Promise<{ done: true } | Refused>
	/** Deletes the folder `id` of the owner; its boards go to the default folder. */
	deleteFolder: (id: string) => Promise<{ done: true } | Refused>
	/** Moves `board` of the owner into its folder `folder`. */
	moveBoard: (board: string, folder: string) => Promise<{ done: true } | Refused>
	/** Sends the `.ttufx` bytes `bytes` to become a new board (change `online-import-export`). */
	importBoard: (bytes: Uint8Array) => Promise<{ name: string } | Refused>
	/** Saves `board` as the `.ttufx` file `name`, built in the browser (design D4). */
	download: (board: string, name: string) => Promise<{ done: true } | Refused>
	/** The stored preview of `board` for revision `rev`, or `null` (change `board-thumbnails`). */
	thumbnail: (board: string, rev: number) => Promise<Blob | null>
}

/** The calls of New board from template (change `insert-page-template`, design D7), bound to the
 * session's CSRF token by the wiring. */
export interface FromTemplateCalls {
	readCatalogue: () => Promise<
		{ templates: { id: string; title: string | null; page: string }[] } | Refused
	>
	readCatalogueFile: (id: string) => Promise<{ bytes: Uint8Array } | Refused>
	readTemplate: (id: string) => Promise<{ bytes: Uint8Array } | Refused>
	/** The `.ttufx` bytes of a new board made from the template `bytes`, built in the browser. */
	boardFromTemplate: (bytes: Uint8Array) => Promise<{ bytes: Uint8Array } | Refused>
	/** Stores the `.ttufx` bytes `bytes` as a new personal template of the owner. */
	importTemplate: (bytes: Uint8Array) => Promise<{ id: string } | Refused>
}

/** The calls of the Share dialog of one board, bound to the session and the board. */
export type BoardShare = Omit<
	ShareDialogProps,
	'open' | 't' | 'pages' | 'currentPage' | 'onClose'
> & {
	readPages: () => Promise<{ pages: BoardPage[] } | Refused>
}

interface Props {
	/** The session of the browser on the server. */
	readSession: () => Promise<SessionInfo>
	/** The address that starts a sign-in with `provider` and comes back to this page. */
	startOf: (provider: string) => string
	/** The calls of the page with the CSRF token `csrf`. */
	calls: (csrf: string) => DocumentsCalls
	/** The address of the board `name`. */
	boardAddress: (name: string) => string
	/** The calls of the Share dialog of `board` with the CSRF token `csrf`. */
	share: (csrf: string, board: string) => BoardShare
	/** The calls of the Versions dialog of `board` with the CSRF token `csrf`. */
	versions: (csrf: string, board: string) => VersionsCalls
	/** The calls of the card Templates with the CSRF token `csrf` (change
	 * `personal-page-templates`). */
	templates: (csrf: string) => TemplatesCalls
	/** The address of the template editor of the template `id`. */
	templateAddress: (id: string) => string
	/** The calls of New board from template with the CSRF token `csrf`. */
	fromTemplate: (csrf: string) => FromTemplateCalls
	/** Opens the address `address` in place of the page. */
	open: (address: string) => void
	/** The verdict of the codec on a `.ttufx` file: `null` when it opens, else its code. */
	checkFile: (bytes: Uint8Array) => Promise<string | null>
	/** Deletes the account of the session with the CSRF token `csrf`. */
	deleteAccount: (csrf: string) => Promise<Deletion>
	/** The address that re-authenticates the session at `provider` before a deletion (change
	 * `privacy-reauth-retention`, design D6). */
	reauthOf: (provider: string) => string
	/** What the address of the page brought back from a re-authentication: whether to open the
	 * deletion dialog again, and whether the re-authentication was refused or failed. */
	returned: { reopen: boolean; refused: boolean }
	/** The logo of the server's theme (change `server-theme`, design D8). */
	logo?: Promise<Logo | null>
}

/** The reason shown for the refusal `code` of an import, by the browser's codec or the server
 * (change `online-import-export`, design D7). */
function importReason(code: string): Key {
	switch (code) {
		case 'invalidFile':
		case 'invalid-file':
			return 'documents.importInvalid'
		case 'fileFormatTooNew':
		case 'too-new':
			return 'documents.importTooNew'
		case 'quota-exceeded':
			return 'documents.importQuota'
		case 'bad-image':
			return 'documents.importBadImage'
		case 'too-large':
		case 'too-large-unpacked':
			return 'documents.importTooLarge'
		case 'import-running':
			return 'documents.importRunning'
		default:
			return 'documents.importFailed'
	}
}

/**
 * The documents page of a signed-in owner (change `documents-page`, design D8): the backup
 * banner, always visible, and the sections My boards and Shared with me; the sign-in screen
 * without a session. In the browser's language (design D10). Its calls are props: it makes no
 * network call.
 */
export function DocumentsPage({
	readSession,
	startOf,
	calls,
	boardAddress,
	share,
	versions,
	templates,
	templateAddress,
	fromTemplate: fromTemplateCalls,
	open,
	checkFile,
	deleteAccount,
	reauthOf,
	returned,
	logo,
}: Props) {
	const t = (key: Key) => translate(screenLanguage(navigator.language), key)
	const [session, setSession] = useState<SessionInfo | null>(null)
	const [list, setList] = useState<DocumentsList | null>(null)
	/** The board whose title is being edited, and the title typed. */
	const [query, setQuery] = useState('')
	/** The dialog New board from template is open (change `insert-page-template`, design D7). */
	const [fromTemplate, setFromTemplate] = useState(false)
	const [fromTemplateRefusal, setFromTemplateRefusal] = useState<string | null>(null)
	/** The notice of the last Copy to my templates, and a count that makes the card read again. */
	const [copyNotice, setCopyNotice] = useState<string | null>(null)
	const [templatesRead, setTemplatesRead] = useState(0)
	const closeFromTemplate = useCallback(() => {
		setFromTemplate(false)
		setFromTemplateRefusal(null)
		setCopyNotice(null)
	}, [])
	/** The board whose Share dialog is open, with its pages and calls. */
	const [sharing, setSharing] = useState<{
		name: string
		pages: BoardPage[]
		calls: BoardShare
	} | null>(null)
	/** The board whose Versions dialog is open, with its title shown and its calls. */
	const [versioning, setVersioning] = useState<{
		name: string
		title: string
		calls: VersionsCalls
	} | null>(null)
	const [editing, setEditing] = useState<{ name: string; title: string } | null>(null)
	/** The board whose More menu is open: at most one (design D3). */
	const [openMenu, setOpenMenu] = useState<string | null>(null)
	/** The More button of each board row, by board name, to give the focus back (design D5). */
	const moreButtons = useRef(new Map<string, HTMLButtonElement>())
	/** The hidden file field of Import a board. */
	const chooser = useRef<HTMLInputElement>(null)
	/** The message of the last refused import, if any. */
	const [refusal, setRefusal] = useState<string | null>(null)
	/** Whether the confirmation of Delete my account is open: again on the way back from a
	 * re-authentication (design D6). */
	const [deleting, setDeleting] = useState(returned.reopen)
	/** Whether the re-authentication of the deletion came back refused or failed. */
	const [reauthFailed, setReauthFailed] = useState(returned.refused)
	const closeDeleting = useCallback(() => setDeleting(false), [])
	/** Whether the last deletion of the account was refused, and whether it was done. */
	const [deleteFailed, setDeleteFailed] = useState(false)
	const [deleted, setDeleted] = useState(false)
	/** The dialog New folder is open, with the text of its last refusal (change `board-folders`). */
	const [naming, setNaming] = useState<{ refusal: string | null } | null>(null)
	/** The button New folder, to give the focus back when its dialog closes. */
	const newFolderButton = useRef<HTMLButtonElement>(null)
	const closeNaming = useCallback(() => {
		setNaming(null)
		newFolderButton.current?.focus()
	}, [])
	/** The folder being renamed, with the text of the last refusal. */
	const [renamingFolder, setRenamingFolder] = useState<{
		id: string
		name: string
		refusal: string | null
	} | null>(null)
	/** The board whose dialog Move to is open, with its folder (change `board-folders`). */
	const [moving, setMoving] = useState<{ name: string; title: string; folder: string } | null>(null)
	/** The board whose More button takes the focus once the listing is drawn again. */
	const focusRow = useRef<string | null>(null)
	useEffect(() => {
		if (list === null || focusRow.current === null) return
		moreButtons.current.get(focusRow.current)?.focus()
		focusRow.current = null
	}, [list])
	/** The folder whose deletion is being confirmed. */
	const [deletingFolder, setDeletingFolder] = useState<{ id: string; name: string } | null>(null)
	/** The More button of each custom folder, by folder id, to give the focus back. */
	const folderButtons = useRef(new Map<string, HTMLButtonElement>())

	useEffect(() => {
		let cancelled = false
		void readSession().then((info) => {
			if (!cancelled) setSession(info)
		})
		return () => {
			cancelled = true
		}
	}, [readSession])

	const csrf = session?.signedIn ? (session.csrf ?? '') : null
	/** The calls of the card Templates, made once per session so that the card reads its list once. */
	const templateCalls = useMemo(() => (csrf === null ? null : templates(csrf)), [csrf, templates])
	const reload = useCallback(async () => {
		if (csrf === null) return
		const answer = await calls(csrf).read()
		if (!('refused' in answer)) setList(answer)
	}, [csrf, calls])

	useEffect(() => {
		void reload()
	}, [reload])

	const create = async () => {
		if (csrf === null) return
		const answer = await calls(csrf).create()
		if (!('refused' in answer)) open(boardAddress(answer.name))
	}

	/** The two sections of the dialog New board from template (design D7): the catalogue in its
	 * order, the personal templates the last changed first. */
	// biome-ignore lint/correctness/useExhaustiveDependencies: the calls are rebuilt each render; the lists depend on the session.
	const loadTemplates = useCallback(async () => {
		if (csrf === null) return { server: [], mine: [] }
		const [server, mine] = await Promise.all([
			fromTemplateCalls(csrf).readCatalogue(),
			templates(csrf).read(),
		])
		return {
			server:
				'refused' in server
					? []
					: server.templates.map((e) => ({ id: e.id, name: e.title || e.page })),
			mine:
				'refused' in mine
					? []
					: mine.templates.map((e) => ({ id: e.id, name: e.title || t('templates.untitled') })),
		}
	}, [csrf])

	/** Choosing an entry of New board from template (design D7): the template's file made a board
	 * file in the browser, imported as a new board of the owner and opened as New board does. */
	const createFromTemplate = async (source: 'server' | 'mine', id: string) => {
		if (csrf === null) return
		const own = fromTemplateCalls(csrf)
		const refused = (code: string) =>
			setFromTemplateRefusal(
				t('documents.fromTemplateRefused').replace('{reason}', t(importReason(code))),
			)
		const read = source === 'server' ? await own.readCatalogueFile(id) : await own.readTemplate(id)
		if ('refused' in read) return refused(read.refused)
		const made = await own.boardFromTemplate(read.bytes)
		if ('refused' in made) return refused(made.refused)
		const answer = await calls(csrf).importBoard(made.bytes)
		if ('refused' in answer) return refused(answer.refused)
		open(boardAddress(answer.name))
	}

	/** Copy to my templates (design D7): the catalogue file sent unchanged as a new personal
	 * template, then the card Templates reads its list again. */
	const copyTemplate = async (id: string) => {
		if (csrf === null) return
		const own = fromTemplateCalls(csrf)
		const refused = (code: string) =>
			setCopyNotice(t('documents.copyRefused').replace('{reason}', t(templateReason(code))))
		const read = await own.readCatalogueFile(id)
		if ('refused' in read) return refused(read.refused)
		const answer = await own.importTemplate(read.bytes)
		if ('refused' in answer) return refused(answer.refused)
		const listed = await own.readCatalogue()
		const entry = 'refused' in listed ? undefined : listed.templates.find((e) => e.id === id)
		setCopyNotice(t('documents.copied').replace('{title}', entry?.title || entry?.page || id))
		setTemplatesRead((n) => n + 1)
	}

	const rename = async () => {
		if (csrf === null || editing === null) return
		const wanted = editing.title.trim()
		setEditing(null)
		if (wanted === '') return
		await calls(csrf).rename(editing.name, wanted)
		await reload()
	}

	/** Import a board (change `online-import-export`, design D1): the codec checks the file in
	 * the browser, then the server makes it a new board of the owner. */
	const importFile = async (file: File) => {
		if (csrf === null) return
		setRefusal(null)
		const refused = (code: string) => {
			const reason = importReason(code)
			setRefusal(
				t('documents.importRefused').replace('{file}', file.name).replace('{reason}', t(reason)),
			)
		}
		const bytes = new Uint8Array(await file.arrayBuffer())
		const checked = await checkFile(bytes)
		if (checked !== null) return refused(checked)
		const answer = await calls(csrf).importBoard(bytes)
		if ('refused' in answer) return refused(answer.refused)
		await reload()
	}

	/** The reason shown for the refusal `code` of a folder name (change `board-folders`). */
	const folderReason = (code: string): Key =>
		code === 'too-many-folders'
			? 'folders.tooMany'
			: code === 'bad-folder-name'
				? 'folders.badName'
				: 'folders.failed'

	/** New folder, confirmed: the folder created, then the listing read again (design D6). */
	const createFolder = async (name: string) => {
		if (csrf === null) return
		const answer = await calls(csrf).createFolder(name)
		if ('refused' in answer) {
			setNaming({
				refusal: t('folders.createRefused').replace('{reason}', t(folderReason(answer.refused))),
			})
			return
		}
		setNaming(null)
		await reload()
		newFolderButton.current?.focus()
	}

	/** Rename folder, confirmed: the folder renamed, then the listing read again and the focus on
	 * its More button (design D6). */
	const renameFolder = async (id: string, name: string) => {
		if (csrf === null) return
		const answer = await calls(csrf).renameFolder(id, name)
		if ('refused' in answer) {
			setRenamingFolder({
				id,
				name,
				refusal: t('folders.renameRefused').replace('{reason}', t(folderReason(answer.refused))),
			})
			return
		}
		setRenamingFolder(null)
		await reload()
		folderButtons.current.get(id)?.focus()
	}

	/** Runs the action `action` of the More menu of the folder `folder` (design D6). */
	const chooseForFolder = (folder: { id: string; name: string }, action: string) => {
		if (action === 'rename') setRenamingFolder({ ...folder, refusal: null })
		if (action === 'delete') setDeletingFolder(folder)
	}

	/** Delete of a folder, confirmed: the server returns its boards to the default folder, then the
	 * listing is read again (design D6). */
	const deleteFolder = async (id: string) => {
		setDeletingFolder(null)
		if (csrf === null) return
		await calls(csrf).deleteFolder(id)
		await reload()
	}

	/** The title shown for `entry`: its own, or "Untitled board". */
	const shown = (entry: { title: string }) => entry.title || t('documents.untitled')

	const duplicate = async (entry: BoardEntry) => {
		if (csrf === null) return
		await calls(csrf).duplicate(entry.name, t('documents.copyOf').replace('{title}', shown(entry)))
		await reload()
	}

	const remove = async (entry: BoardEntry) => {
		if (csrf === null) return
		if (!window.confirm(t('documents.deleteConfirm'))) {
			moreButtons.current.get(entry.name)?.focus()
			return
		}
		await calls(csrf).remove(entry.name)
		await reload()
	}

	const restore = async (entry: TrashEntry) => {
		if (csrf === null) return
		await calls(csrf).restore(entry.name)
		await reload()
	}

	const forever = async (entry: TrashEntry) => {
		if (csrf === null || !window.confirm(t('documents.foreverConfirm'))) return
		await calls(csrf).forever(entry.name)
		await reload()
	}

	const download = async (entry: BoardEntry) => {
		if (csrf === null) return
		await calls(csrf).download(entry.name, `${entry.title.trim() || 'untitled'}.ttufx`)
	}

	const openShare = async (entry: BoardEntry) => {
		if (csrf === null) return
		const boardCalls = share(csrf, entry.name)
		const answer = await boardCalls.readPages()
		if (!('refused' in answer))
			setSharing({ name: entry.name, pages: answer.pages, calls: boardCalls })
	}

	/** Move to, confirmed: the board moved into `folder` unless it is already there, then the
	 * listing read again and the focus on the More button of its row (change `board-folders`). */
	const moveTo = async (board: string, from: string, folder: string) => {
		setMoving(null)
		if (csrf === null || folder === from) {
			moreButtons.current.get(board)?.focus()
			return
		}
		await calls(csrf).moveBoard(board, folder)
		// The row is drawn again in its new folder: its More button takes the focus once drawn.
		focusRow.current = board
		await reload()
	}

	/** Runs the action `id` of the More menu of `entry` (design D6). */
	const choose = (entry: BoardEntry, id: string) => {
		switch (id) {
			case 'rename':
				return setEditing({ name: entry.name, title: entry.title })
			case 'duplicate':
				return void duplicate(entry)
			case 'share':
				return void openShare(entry)
			case 'versions':
				if (csrf !== null)
					setVersioning({
						name: entry.name,
						title: shown(entry),
						calls: versions(csrf, entry.name),
					})
				return
			case 'download':
				return void download(entry)
			case 'delete':
				return void remove(entry)
		}
	}

	/** Delete my account, confirmed (design D8): the sign-in screen once the server deleted it. */
	const removeAccount = async () => {
		if (csrf === null) return
		setDeleteFailed(false)
		setReauthFailed(false)
		const deletion = await deleteAccount(csrf)
		if (deletion === 'reauth') {
			// The provider confirms the sign-in, then the page comes back with the dialog open.
			open(reauthOf(session?.provider ?? session?.providers[0] ?? 'google'))
			return
		}
		if (deletion !== 'deleted') {
			setDeleteFailed(true)
			return
		}
		setDeleting(false)
		setList(null)
		setDeleted(true)
		setSession({ signedIn: false, providers: session?.providers ?? [] })
	}

	if (session === null) return null
	if (!session.signedIn) {
		return (
			<SignInScreen
				t={t}
				providers={session.providers}
				startOf={startOf}
				message={deleted ? 'auth.accountDeleted' : undefined}
				logo={logo}
			/>
		)
	}
	const date = new Intl.DateTimeFormat(navigator.language, { dateStyle: 'medium' })
	/** The row of the board `entry`: its title (or the title field), its date and its More menu;
	 * with Move to when `folder`, the board's folder under "My boards", is given. */
	const boardRow = (entry: BoardEntry, folder?: string) => (
		<li key={entry.name} className="documents-row">
			<BoardPreview
				href={boardAddress(entry.name)}
				rev={entry.thumbnail ?? null}
				read={(rev) =>
					csrf === null ? Promise.resolve(null) : calls(csrf).thumbnail(entry.name, rev)
				}
			/>
			{editing?.name === entry.name ? (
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
				<a data-testid="board-title" href={boardAddress(entry.name)}>
					{shown(entry)}
				</a>
			)}
			<span className="documents-date">{date.format(new Date(entry.updated))}</span>
			<MoreMenu
				t={t}
				title={shown(entry)}
				open={openMenu === entry.name}
				onOpenChange={(open) => setOpenMenu(open ? entry.name : null)}
				onChoose={(id) =>
					id === 'move' && folder !== undefined
						? setMoving({ name: entry.name, title: shown(entry), folder })
						: choose(entry, id)
				}
				groups={rowMenuGroups({ move: folder !== undefined })}
				buttonRef={(element) => {
					if (element) moreButtons.current.set(entry.name, element)
					else moreButtons.current.delete(entry.name)
				}}
			/>
		</li>
	)
	/** The words the grouping of the folders needs (change `board-folders`, design D6). */
	const labels: FolderLabels = {
		untitled: t('documents.untitled'),
		defaultFolder: t('folders.defaultFolder'),
	}
	/** The card "Shared with me": the folders of the creators, each followed by its creator's
	 * name, without any folder action (design D6). */
	const shared = (listing: DocumentsList) => (
		<section className="documents-section" aria-label={t('documents.shared')}>
			<h2>{t('documents.shared')}</h2>
			{sharedGroups(listing, query, labels).map(({ folder, creator, boards }) => (
				<FolderGroup
					key={folder.id}
					label={folderLabel(folder, labels.defaultFolder)}
					creator={creator}
					empty={t('folders.empty')}
				>
					{boards.map((entry) => boardRow(entry))}
				</FolderGroup>
			))}
		</section>
	)
	/** The card "My boards": its actions, then its folders in order (design D6). */
	const mine = (listing: DocumentsList, actions: ReactNode) => (
		<section className="documents-section" aria-label={t('documents.mine')}>
			<h2>{t('documents.mine')}</h2>
			{actions}
			{myFolders(listing, query, labels).map(({ folder, boards }) => (
				<FolderGroup
					key={folder.id}
					label={folderLabel(folder, labels.defaultFolder)}
					empty={t('folders.empty')}
					actions={
						folder.default ? undefined : (
							<MoreMenu
								t={t}
								title={folderLabel(folder, labels.defaultFolder)}
								name={t('folders.moreFor').replace('{name}', folder.name ?? '')}
								groups={folderMenuGroups()}
								open={openMenu === `folder:${folder.id}`}
								onOpenChange={(open) => setOpenMenu(open ? `folder:${folder.id}` : null)}
								onChoose={(id) => chooseForFolder({ id: folder.id, name: folder.name ?? '' }, id)}
								buttonRef={(element) => {
									if (element) folderButtons.current.set(folder.id, element)
									else folderButtons.current.delete(folder.id)
								}}
							/>
						)
					}
				>
					{boards.map((entry) => boardRow(entry, entry.folder))}
				</FolderGroup>
			))}
		</section>
	)
	const trash = (entries: TrashEntry[]) => (
		<section className="documents-section" aria-label={t('documents.trash')}>
			<h2>{t('documents.trash')}</h2>
			<ul>
				{entries
					.filter((entry) => matches(shown(entry), query))
					.map((entry) => (
						<li key={entry.name} className="documents-row">
							<span className="documents-title" data-testid="board-title">
								{shown(entry)}
							</span>
							<span className="documents-date">{date.format(new Date(entry.deleted))}</span>
							<div className="documents-actions">
								<button
									type="button"
									className="documents-button"
									onClick={() => void restore(entry)}
								>
									{t('documents.restore')}
								</button>
								<button
									type="button"
									className="documents-button documents-button-danger"
									onClick={() => void forever(entry)}
								>
									{t('documents.forever')}
								</button>
							</div>
						</li>
					))}
			</ul>
		</section>
	)
	return (
		<div className="documents-page" data-testid="documents-page">
			<div className="documents-sticky">
				{/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: This header is outside main and has the implicit banner role. */}
				<header className="documents-top" aria-labelledby="documents-title">
					<ServerLogo
						logo={logo}
						fallback={
							<span
								className="documents-logo-placeholder"
								data-testid="documents-logo-placeholder"
								aria-hidden="true"
							/>
						}
					/>
					<h1 id="documents-title">TimeToUnfix</h1>
					<DocumentsAbout t={t} />
				</header>
				<div className="documents-notice">
					<p className="documents-banner" role="note">
						{t('documents.banner')}
					</p>
					<PrivacyLink t={t} />
				</div>
			</div>
			<main>
				<div className="documents-toolbar">
					<input
						ref={chooser}
						type="file"
						accept=".ttufx"
						hidden
						data-testid="import-file"
						onChange={(event) => {
							const file = event.target.files?.[0]
							event.target.value = ''
							if (file) void importFile(file)
						}}
					/>
					<input
						type="search"
						className="documents-search"
						aria-label={t('documents.search')}
						placeholder={t('documents.search')}
						value={query}
						onChange={(event) => setQuery(event.target.value)}
					/>
				</div>
				{refusal && (
					<p className="documents-refusal" role="alert">
						{refusal}
					</p>
				)}
				{list && (
					<div className="documents-list" data-testid="documents-list">
						{mine(
							list,
							// New board and Import a board lead the card My boards (change
							// `personal-page-templates`, design D12).
							<div className="documents-card-actions">
								<button
									type="button"
									className="documents-button-primary"
									onClick={() => void create()}
								>
									{t('documents.new')}
								</button>
								<button
									type="button"
									className="documents-button"
									onClick={() => chooser.current?.click()}
								>
									{t('documents.import')}
								</button>
								{/* New board from template (change `insert-page-template`, design D7). */}
								<button
									type="button"
									className="documents-button"
									aria-haspopup="dialog"
									onClick={() => setFromTemplate(true)}
								>
									{t('documents.fromTemplate')}
								</button>
								{/* New folder (change `board-folders`, design D6). */}
								<button
									ref={newFolderButton}
									type="button"
									className="documents-button"
									aria-haspopup="dialog"
									onClick={() => setNaming({ refusal: null })}
								>
									{t('folders.new')}
								</button>
							</div>,
						)}
						{shared(list)}
						{templateCalls !== null && (
							<TemplatesCard
								key={templatesRead}
								t={t}
								calls={templateCalls}
								templateAddress={templateAddress}
								date={date}
								open={open}
							/>
						)}
						{trash(list.trash)}
					</div>
				)}
				<section className="documents-section documents-account" aria-label={t('account.section')}>
					<h2>{t('account.section')}</h2>
					<button
						type="button"
						className="documents-button-danger"
						onClick={() => {
							setDeleteFailed(false)
							setDeleting(true)
						}}
					>
						{t('account.delete')}
					</button>
				</section>
				{fromTemplate && (
					<NewFromTemplateDialog
						t={t}
						load={loadTemplates}
						onChoose={(source, id) => void createFromTemplate(source, id)}
						refusal={fromTemplateRefusal}
						onCopy={(id) => void copyTemplate(id)}
						notice={copyNotice}
						onClose={closeFromTemplate}
					/>
				)}
				{naming && (
					<FolderNameDialog
						t={t}
						title={t('folders.new')}
						submit={t('folders.create')}
						refusal={naming.refusal}
						onSubmit={(name) => void createFolder(name)}
						onClose={closeNaming}
					/>
				)}
				{renamingFolder && (
					<FolderNameDialog
						t={t}
						title={t('folders.renameTitle')}
						submit={t('documents.rename')}
						initial={renamingFolder.name}
						refusal={renamingFolder.refusal}
						onSubmit={(name) => void renameFolder(renamingFolder.id, name)}
						onClose={() => {
							setRenamingFolder(null)
							folderButtons.current.get(renamingFolder.id)?.focus()
						}}
					/>
				)}
				{moving && list && (
					<MoveToDialog
						t={t}
						title={moving.title}
						folders={myFolders(list, '', labels).map(({ folder }) => ({
							id: folder.id,
							label: folderLabel(folder, labels.defaultFolder),
						}))}
						current={moving.folder}
						onMove={(folder) => void moveTo(moving.name, moving.folder, folder)}
						onClose={() => {
							setMoving(null)
							moreButtons.current.get(moving.name)?.focus()
						}}
					/>
				)}
				{deletingFolder && list && (
					<DeleteFolderDialog
						t={t}
						name={deletingFolder.name}
						defaultName={folderLabel(
							list.folders.find((folder) => folder.default) ?? {
								id: '',
								name: null,
								default: true,
							},
							labels.defaultFolder,
						)}
						onConfirm={() => void deleteFolder(deletingFolder.id)}
						onClose={() => {
							setDeletingFolder(null)
							folderButtons.current.get(deletingFolder.id)?.focus()
						}}
					/>
				)}
				{deleting && (
					<DeleteAccountDialog
						t={t}
						failed={deleteFailed}
						reauthFailed={reauthFailed}
						onConfirm={() => void removeAccount()}
						onClose={closeDeleting}
					/>
				)}
				{sharing && (
					<ShareDialog
						{...sharing.calls}
						open
						t={t}
						pages={sharing.pages}
						currentPage={sharing.pages[0]?.id ?? ''}
						onClose={() => {
							setSharing(null)
							moreButtons.current.get(sharing.name)?.focus()
						}}
					/>
				)}
				{versioning && (
					<VersionsDialog
						{...versioning.calls}
						title={versioning.title}
						t={t}
						onClose={() => {
							setVersioning(null)
							moreButtons.current.get(versioning.name)?.focus()
						}}
					/>
				)}
			</main>
		</div>
	)
}
