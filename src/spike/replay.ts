import type { Editor, TLRecord } from 'tldraw'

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

/** Record types stored in the document: what a user would call the content of the diagram. */
const DOCUMENT_TYPES = new Set(['shape', 'page', 'asset', 'binding', 'document'])

function changedDocument(diff: {
	added: Record<string, TLRecord>
	updated: Record<string, [TLRecord, TLRecord]>
	removed: Record<string, TLRecord>
}): boolean {
	const isDocument = (r: TLRecord) => DOCUMENT_TYPES.has(r.typeName)
	return (
		Object.values(diff.added).some(isDocument) ||
		Object.values(diff.removed).some(isDocument) ||
		Object.values(diff.updated).some(([, to]) => isDocument(to))
	)
}

/**
 * Makes undo and redo skip history entries that only changed the selection, the camera or
 * other session state. The engine records a selection change as its own step, so after
 * "select, edit text" one undo would only restore the previous selection and the user
 * would see nothing happen.
 */
export function skipSelectionOnlySteps(editor: Editor): () => void {
	const original = { undo: editor.undo, redo: editor.redo }
	const wrap = (name: 'undo' | 'redo', canStep: () => boolean) => {
		const base = original[name].bind(editor)
		;(editor as unknown as Record<string, unknown>)[name] = (...args: never[]) => {
			let guard = 0
			let changed = false
			do {
				const diff = editor.store.extractingChanges(() => {
					;(base as (...a: never[]) => Editor)(...args)
				})
				changed = changedDocument(diff as never)
			} while (!changed && canStep() && guard++ < 50)
			return editor
		}
	}
	wrap('undo', () => editor.getCanUndo())
	wrap('redo', () => editor.getCanRedo())
	return () => {
		;(editor as unknown as Record<string, unknown>).undo = original.undo
		;(editor as unknown as Record<string, unknown>).redo = original.redo
	}
}
