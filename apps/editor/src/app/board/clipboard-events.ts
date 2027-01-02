/** The part of an event target that decides whether the board owns a clipboard event. */
export interface ClipboardTarget {
	tagName?: string
	isContentEditable?: boolean
}

/** What the board knows about itself when a clipboard event arrives. */
export interface ClipboardState {
	/** A shape is open for editing: copy, cut and paste belong to its text. */
	editing: boolean
	/** A drag, a resize or a brush is running. */
	gesture: boolean
}

const EDITABLE = new Set(['INPUT', 'TEXTAREA', 'SELECT'])

/**
 * True when a `copy`, `cut` or `paste` event is the board's command on shapes. It is not while a
 * text is open (the text editor is a text field and the browser acts), not during a gesture, and
 * not when the event comes from a text field or an editable element outside the board.
 */
export function boardOwnsClipboardEvent(
	target: ClipboardTarget | null,
	state: ClipboardState,
): boolean {
	if (state.editing || state.gesture) return false
	if (!target) return true
	if (target.isContentEditable) return false
	return !EDITABLE.has((target.tagName ?? '').toUpperCase())
}
