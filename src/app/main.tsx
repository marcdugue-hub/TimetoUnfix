import './text/rich-text.css'
import './ui.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BoardPage } from './BoardPage'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root')
createRoot(root).render(
	<StrictMode>
		<BoardPage />
	</StrictMode>,
)
