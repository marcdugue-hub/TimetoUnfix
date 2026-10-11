import type { Editor } from 'tldraw'
import { registerLayering } from './layering'
import { registerNonOverlap } from './nonOverlap'
import { trackReplays } from './replay'

/** Installs the spike behaviors on an editor. Returns the cleanup. */
export function registerSpike(editor: Editor): () => void {
	const offReplays = trackReplays(editor)
	const offLayering = registerLayering(editor)
	const offNonOverlap = registerNonOverlap(editor)
	return () => {
		offReplays()
		offLayering()
		offNonOverlap()
	}
}
