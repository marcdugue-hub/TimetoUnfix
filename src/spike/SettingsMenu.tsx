import { useState } from 'react'
import { useEditor, useValue } from 'tldraw'
import { isNonOverlapEnabled, setNonOverlapEnabled } from './nonOverlap'

/**
 * Document settings menu (spike): an in-app menu with one option, the Base non-overlap
 * switch. A native menu entry for the same option would go through the HostAdapter later.
 */
export function SettingsMenu() {
	const editor = useEditor()
	const [open, setOpen] = useState(false)
	const enabled = useValue('baseNonOverlap', () => isNonOverlapEnabled(editor), [editor])

	return (
		<div
			style={{
				pointerEvents: 'all',
				display: 'flex',
				flexDirection: 'column',
				alignItems: 'center',
			}}
		>
			<button
				type="button"
				data-testid="settings-button"
				aria-expanded={open}
				onClick={() => setOpen((v) => !v)}
				style={{ margin: 8, padding: '4px 10px', cursor: 'pointer' }}
			>
				Document settings
			</button>
			{open && (
				<div
					data-testid="settings-menu"
					role="menu"
					style={{
						background: '#fff',
						border: '1px solid #bbb',
						borderRadius: 6,
						padding: 10,
						boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
					}}
				>
					<button
						type="button"
						role="switch"
						aria-checked={enabled}
						data-testid="setting-base-non-overlap"
						onClick={() => setNonOverlapEnabled(editor, !enabled)}
						style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}
					>
						<span aria-hidden="true">{enabled ? '[x]' : '[ ]'}</span>
						Bases do not overlap
					</button>
				</div>
			)}
		</div>
	)
}
