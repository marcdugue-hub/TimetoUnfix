import './text/fonts.css'
import './text/rich-text.css'
import './ui.css'
import './theme/tokens.css'
import './theme/screens.css'
import './theme/providers.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { electronHost } from '../host/electron'
import { webHost } from '../host/web'
import { screenLanguage } from './account/language'
import { PrivacyPage } from './account/PrivacyPage'
import { BoardPage } from './BoardPage'
import { boardFromTemplate, buildFile, checkFile } from './board/gateway'
import {
	deleteAccount,
	readAccountMarker,
	readSession,
	readSignInMarker,
	reauthAddress,
	startAddress,
} from './collab/auth'
import { readCatalogue, readCatalogueFile } from './collab/catalogue'
import * as boards from './collab/documents'
import { newLink, readLinks, setLink } from './collab/links'
import { addOwner, readOwners, removeOwner } from './collab/owners'
import { isPrivacyAddress, readPrivacyFacts } from './collab/privacy'
import {
	createTemplate,
	deleteTemplate,
	duplicateTemplate,
	importTemplate,
	readTemplate,
	readTemplates,
	renameTemplate,
} from './collab/templates'
import { readTheme } from './collab/theme'
import { getThumbnail } from './collab/thumbnails'
import { createVersion, readVersions, restoreVersion } from './collab/versions'
import { DocumentsPage } from './documents/DocumentsPage'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root')
// The desktop shell's preload gives the page `window.ttufx`; any other page is a plain browser,
// the test and dev bench.
const host = window.ttufx ? electronHost() : webHost()
const fetcher = (input: string, init?: RequestInit) => fetch(input, init)
// The documents page of the online server (change `documents-page`, design D8).
const documents = !window.ttufx && boards.isDocumentsAddress(window.location)
// The way back from a re-authentication before a deletion (change `privacy-reauth-retention`,
// design D6): the markers read once and removed from the address.
const replaceAddress = (address: string) => window.history.replaceState(null, '', address)
const reopen = documents && readAccountMarker(window.location, replaceAddress)
const returned = {
	reopen,
	refused: reopen && readSignInMarker(window.location, replaceAddress) !== null,
}
// The privacy page of the online server (change `account-deletion-privacy`, design D9).
const privacy = !window.ttufx && isPrivacyAddress(window.location)
// The template editor of the online server (change `personal-page-templates`, design D10).
const template = window.ttufx ? null : new URLSearchParams(window.location.search).get('template')
// The theme of the online server (change `server-theme`, design D7): read once in the online mode
// only, never by the desktop app; its stylesheet goes after the page's own.
const online =
	!window.ttufx &&
	(privacy ||
		documents ||
		template !== null ||
		new URLSearchParams(window.location.search).has('board'))
const theme = online ? readTheme(fetcher) : null
void theme?.then(({ stylesheet }) => {
	if (stylesheet === null) return
	const link = document.createElement('link')
	link.rel = 'stylesheet'
	link.href = stylesheet
	document.head.append(link)
})
const logo = theme?.then((read) => read.logo)
// The calls of the card Templates of the documents page (change `personal-page-templates`).
const templateCalls = (csrf: string) => ({
	read: () => readTemplates(fetcher, csrf),
	create: () => createTemplate(fetcher, csrf),
	rename: (id: string, title: string) => renameTemplate(fetcher, csrf, id, title),
	duplicate: (id: string, title: string) => duplicateTemplate(fetcher, csrf, id, title),
	remove: (id: string) => deleteTemplate(fetcher, csrf, id),
})
createRoot(root).render(
	<StrictMode>
		{privacy ? (
			<PrivacyPage
				language={screenLanguage(navigator.language)}
				facts={readPrivacyFacts(fetcher)}
				logo={logo}
			/>
		) : documents ? (
			<DocumentsPage
				readSession={() => readSession(fetcher)}
				startOf={(provider) => startAddress(provider, window.location)}
				calls={(csrf) => ({
					read: () => boards.readDocuments(fetcher, csrf),
					create: () => boards.createBoard(fetcher, csrf),
					rename: (board, title) => boards.renameBoard(fetcher, csrf, board, title),
					duplicate: (board, title) => boards.duplicateBoard(fetcher, csrf, board, title),
					remove: (board) => boards.deleteBoard(fetcher, csrf, board),
					restore: (board) => boards.restoreBoard(fetcher, csrf, board),
					forever: (board) => boards.deleteForever(fetcher, csrf, board),
					createFolder: (name) => boards.createFolder(fetcher, csrf, name),
					renameFolder: (id, name) => boards.renameFolder(fetcher, csrf, id, name),
					deleteFolder: (id) => boards.deleteFolder(fetcher, csrf, id),
					moveBoard: (board, folder) => boards.moveBoard(fetcher, csrf, board, folder),
					importBoard: (bytes) => boards.importBoard(fetcher, csrf, bytes),
					download: async (board, name) => {
						const read = await boards.readBoardFile(fetcher, csrf, board)
						if ('refused' in read) return read
						const bytes = await buildFile(read.document, read.title, read.assets)
						await host.saveFile({ name, bytes }, 'save')
						return { done: true }
					},
					thumbnail: (board, rev) => getThumbnail(fetcher, csrf, board, rev),
				})}
				boardAddress={(name) => `/?board=${encodeURIComponent(name)}`}
				share={(csrf, board) => ({
					readPages: () => boards.readPages(fetcher, csrf, board),
					read: () => readLinks(fetcher, csrf, board),
					set: (kind, pages) => setLink(fetcher, csrf, board, kind, pages),
					regenerate: (kind) => newLink(fetcher, csrf, board, kind),
					copy: (text) =>
						navigator.clipboard.writeText(text).then(
							() => true,
							() => false,
						),
					address: (kind, token) =>
						`${window.location.origin}/?board=${encodeURIComponent(board)}&${kind}=${token}`,
					readOwners: () => readOwners(fetcher, csrf, board),
					addOwner: (email) => addOwner(fetcher, csrf, board, email),
					removeOwner: (id) => removeOwner(fetcher, csrf, board, id),
				})}
				versions={(csrf, board) => ({
					read: () => readVersions(fetcher, csrf, board),
					restore: (id) => restoreVersion(fetcher, csrf, board, id),
					create: () => createVersion(fetcher, csrf, board),
				})}
				templates={templateCalls}
				templateAddress={(id) => `/?template=${encodeURIComponent(id)}`}
				fromTemplate={(csrf) => ({
					readCatalogue: () => readCatalogue(fetcher, csrf),
					readCatalogueFile: (id) => readCatalogueFile(fetcher, csrf, id),
					readTemplate: (id) => readTemplate(fetcher, csrf, id),
					boardFromTemplate,
					importTemplate: (bytes) => importTemplate(fetcher, csrf, bytes),
				})}
				open={(address) => window.location.assign(address)}
				checkFile={checkFile}
				deleteAccount={(csrf) => deleteAccount(fetcher, csrf)}
				reauthOf={reauthAddress}
				returned={returned}
				logo={logo}
			/>
		) : (
			<BoardPage host={host} shell={!!window.ttufx} logo={logo} template={template} />
		)}
	</StrictMode>,
)
