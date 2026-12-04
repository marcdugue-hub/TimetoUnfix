import './text/fonts.css'
import './text/rich-text.css'
import './ui.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { electronHost } from '../host/electron'
import { webHost } from '../host/web'
import { BoardPage } from './BoardPage'
import { readSession, startAddress } from './collab/auth'
import * as boards from './collab/documents'
import { DocumentsPage } from './documents/DocumentsPage'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root')
// The desktop shell's preload gives the page `window.ttufx`; any other page is a plain browser,
// the test and dev bench.
const host = window.ttufx ? electronHost() : webHost()
const fetcher = (input: string, init?: RequestInit) => fetch(input, init)
// The documents page of the online server (change `documents-page`, design D8).
const documents = !window.ttufx && boards.isDocumentsAddress(window.location)
createRoot(root).render(
	<StrictMode>
		{documents ? (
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
				})}
				boardAddress={(name) => `/?board=${encodeURIComponent(name)}`}
				open={(address) => window.location.assign(address)}
			/>
		) : (
			<BoardPage host={host} />
		)}
	</StrictMode>,
)
