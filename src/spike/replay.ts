import type { Editor } from 'tldraw'

const depth = new WeakMap<Editor, number>()

/**
 * Tells whether the editor is replaying history (undo, redo, bail). The engine does not
 * expose this publicly, so the public replay entry points are wrapped. Corrections of the
 * spike behaviors must stay out of a replay: history already holds their effect.
 */
export function trackReplays(editor: Editor): () => void {
	const names = ['undo', 'redo', 'bail', 'bailToMark'] as const
	const originals = names.map((name) => editor[name])
	for (const name of names) {
		const original = editor[name].bind(editor) as (...args: never[]) => Editor
		;(editor as unknown as Record<string, unknown>)[name] = (...args: never[]) => {
			depth.set(editor, (depth.get(editor) ?? 0) + 1)
			try {
				return original(...args)
			} finally {
				depth.set(editor, (depth.get(editor) ?? 1) - 1)
			}
		}
	}
	return () => {
		names.forEach((name, i) => {
			;(editor as unknown as Record<string, unknown>)[name] = originals[i]
		})
	}
}

export function isReplaying(editor: Editor): boolean {
	return (depth.get(editor) ?? 0) > 0
}
