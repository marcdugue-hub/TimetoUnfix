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
