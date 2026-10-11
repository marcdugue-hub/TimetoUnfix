import { Tldraw } from 'tldraw'
import 'tldraw/tldraw.css'
import { registerSpike } from '../spike/register'
import { SettingsMenu } from '../spike/SettingsMenu'
import { spikeShapeUtils } from '../spike/shapes'
import { spikeToolbarComponents, spikeTools, spikeUiOverrides } from '../spike/toolbar'
import { exposeE2E } from './e2e-hook'

export function EditorPage() {
	return (
		<div data-testid="editor-page" style={{ position: 'fixed', inset: 0 }}>
			<Tldraw
				persistenceKey="unfix-spike"
				shapeUtils={spikeShapeUtils}
				tools={spikeTools}
				overrides={spikeUiOverrides}
				components={{ ...spikeToolbarComponents, TopPanel: SettingsMenu }}
				onMount={(editor) => {
					const cleanup = registerSpike(editor)
					exposeE2E(editor)
					return cleanup
				}}
			/>
		</div>
	)
}
