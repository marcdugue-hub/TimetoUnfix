import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { EditorPage } from './EditorPage'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root')
createRoot(root).render(
	<StrictMode>
		<EditorPage />
	</StrictMode>,
)
