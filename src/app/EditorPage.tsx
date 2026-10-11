import { Tldraw } from 'tldraw'
import 'tldraw/tldraw.css'
import { exposeE2E } from './e2e-hook'

export function EditorPage() {
	return (
		<div data-testid="editor-page" style={{ position: 'fixed', inset: 0 }}>
			<Tldraw onMount={exposeE2E} />
		</div>
	)
}
