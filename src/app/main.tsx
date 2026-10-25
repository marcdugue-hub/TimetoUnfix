import './text/fonts.css'
import './text/rich-text.css'
import './ui.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { electronHost } from '../host/electron'
import { webHost } from '../host/web'
import { BoardPage } from './BoardPage'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root')
// The desktop shell's preload gives the page `window.ttufx`; any other page is a plain browser,
// the test and dev bench.
const host = window.ttufx ? electronHost() : webHost()
createRoot(root).render(
	<StrictMode>
		<BoardPage host={host} />
	</StrictMode>,
)
