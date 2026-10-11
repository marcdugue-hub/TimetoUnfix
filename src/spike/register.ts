import type { Editor } from 'tldraw'
import { registerLayering } from './layering'
import { registerNonOverlap } from './nonOverlap'
import { skipSelectionOnlySteps, trackReplays } from './replay'

/** Installs the spike behaviors on an editor. Returns the cleanup. */
export function registerSpike(editor: Editor): () => void {
	// Order matters: replay tracking wraps the skipping wrapper, so every replayed step is tracked.
	const offSkip = skipSelectionOnlySteps(editor)
	const offReplays = trackReplays(editor)
	const offLayering = registerLayering(editor)
	const offNonOverlap = registerNonOverlap(editor)
	return () => {
		offReplays()
		offSkip()
		offLayering()
		offNonOverlap()
	}
}
