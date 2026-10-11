import {
	DefaultToolbar,
	DefaultToolbarContent,
	type TLComponents,
	type TLUiOverrides,
	TldrawUiMenuItem,
	useIsToolSelected,
	useTools,
} from 'tldraw'
import { SpikePostitTool } from './postit'

export const spikeTools = [SpikePostitTool]

export const spikeUiOverrides: TLUiOverrides = {
	actions(_editor, actions) {
		// The engine binds redo to Cmd+Shift+Z and Ctrl+Shift+Z only; Ctrl+Y is the other
		// usual redo on Windows and Linux.
		const redo = actions.redo
		if (redo) redo.kbd = 'cmd+shift+z,ctrl+shift+z,ctrl+y'
		return actions
	},
	tools(editor, tools) {
		tools['spike-postit'] = {
			id: 'spike-postit',
			label: 'Post-it',
			icon: 'tool-note',
			kbd: 'p',
			onSelect() {
				editor.setCurrentTool('spike-postit')
			},
		}
		return tools
	},
}

function SpikeToolbar() {
	const tools = useTools()
	const postit = tools['spike-postit']
	const isSelected = useIsToolSelected(postit)
	return (
		<DefaultToolbar>
			{postit && <TldrawUiMenuItem {...postit} isSelected={isSelected} />}
			<DefaultToolbarContent />
		</DefaultToolbar>
	)
}

export const spikeToolbarComponents: TLComponents = { Toolbar: SpikeToolbar }
