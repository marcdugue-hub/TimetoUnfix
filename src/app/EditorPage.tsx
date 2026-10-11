import { Tldraw } from 'tldraw'
import 'tldraw/tldraw.css'
import { registerSpike } from '../spike/register'
import { spikeShapeUtils } from '../spike/shapes'
import { exposeE2E } from './e2e-hook'

export function EditorPage() {
	return (
		<div data-testid="editor-page" style={{ position: 'fixed', inset: 0 }}>
			<Tldraw
				shapeUtils={spikeShapeUtils}
				onMount={(editor) => {
					const cleanup = registerSpike(editor)
					exposeE2E(editor)
					return cleanup
				}}
			/>
		</div>
	)
}
