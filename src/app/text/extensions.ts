import { type AnyExtension, Extension, wrappingInputRule } from '@tiptap/core'
import { Bold } from '@tiptap/extension-bold'
import { Document } from '@tiptap/extension-document'
import { Heading } from '@tiptap/extension-heading'
import { Italic } from '@tiptap/extension-italic'
import { Link } from '@tiptap/extension-link'
import { BulletList, ListItem } from '@tiptap/extension-list'
import { Paragraph } from '@tiptap/extension-paragraph'
import { Text } from '@tiptap/extension-text'
import { TextAlign } from '@tiptap/extension-text-align'
import { Underline } from '@tiptap/extension-underline'
import { UndoRedo } from '@tiptap/extensions'
import type { Align } from '../../core-pkg/board'
import { Blocks } from './blocks'

/**
 * The extensions of the text editor (rich-post-it, design D6): exactly the nodes and marks of the
 * format, and nothing else. No hard break, code, quote, strike, ordered list or rule; a bullet
 * item holds one paragraph, so a list cannot be nested.
 *
 * The alignment a new paragraph takes is the one of the kind (unfix-shapes-icon-toolbar, design
 * D6): left for a post-it and the horizontal bars, centered for the other labels. A centered
 * paragraph is stored with the center marker like any other; a left one is stored with none.
 *
 * Block input rules (`# `, `## `, `### `, `- `) stay, because the format is Markdown-inspired.
 * Inline ones (`**x**`) are removed: what the user types as characters of the format stays text
 * (spec `rich-text`, "Inline markers typed stay text").
 */
export function textExtensions(defaultAlignment: Align = 'left'): AnyExtension[] {
	return [
		Document,
		Paragraph,
		Text,
		// The shortcuts of headings and bullets are the ones of `Blocks`, which keeps the blocks exclusive.
		Heading.configure({ levels: [1, 2, 3] }).extend({ addKeyboardShortcuts: () => ({}) }),
		// Only the dash starts a list; `*` and `+` at the start of a line stay text.
		BulletList.extend({
			addInputRules() {
				return [wrappingInputRule({ find: /^\s*(-)\s$/, type: this.type })]
			},
			addKeyboardShortcuts: () => ({}),
		}),
		ListItem.extend({ content: 'paragraph' }),
		Bold.extend({
			addInputRules: () => [],
			addPasteRules: () => [],
		}),
		Italic.extend({
			addInputRules: () => [],
			addPasteRules: () => [],
		}),
		Underline,
		// The address is checked by the core before it reaches the editor (`link_address`).
		Link.configure({
			openOnClick: false,
			autolink: false,
			linkOnPaste: false,
			enableClickSelection: false,
		}).extend({ inclusive: () => false }),
		TextAlign.configure({
			types: ['heading', 'paragraph'],
			alignments: ['left', 'center', 'right'],
			defaultAlignment,
		}),
		UndoRedo,
		Blocks,
		ShiftEnter,
	]
}

/** Shift and Enter act as Enter: there is no hard break in the format. */
const ShiftEnter = Extension.create({
	name: 'shiftEnter',
	addKeyboardShortcuts() {
		return {
			'Shift-Enter': () => this.editor.commands.keyboardShortcut('Enter'),
		}
	},
})
