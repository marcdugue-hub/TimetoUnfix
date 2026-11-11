import {
	type AnyExtension,
	Extension,
	Mark,
	mergeAttributes,
	wrappingInputRule,
} from '@tiptap/core'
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
import { closeHistory } from '@tiptap/pm/history'
import { DOMSerializer, Node, type Schema, Slice } from '@tiptap/pm/model'
import { Plugin } from '@tiptap/pm/state'
import type { Align } from '../../core-pkg/board'
import { Blocks } from './blocks'
import { toDoc } from './convert'
import type { TextCodec } from './layout'
import { pastedStructure } from './paste'

/**
 * The extensions of the text editor (rich-post-it, design D6): exactly the nodes and marks of the
 * format, and nothing else. No hard break, code, quote, ordered list or rule; a bullet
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
export function textExtensions(
	defaultAlignment: Align = 'left',
	paste?: { codec: PasteCodec },
): AnyExtension[] {
	return [
		...(paste ? [pasteConvert(defaultAlignment, paste.codec)] : []),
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
		Strike,
		// The address is checked by the core before it reaches the editor (`link_address`).
		Link.configure({
			openOnClick: false,
			autolink: false,
			linkOnPaste: false,
			enableClickSelection: false,
		}).extend({
			inclusive: () => false,
			// The address is shown as a tooltip while the text is edited (text-marks, design D5).
			addAttributes() {
				return {
					...this.parent?.(),
					title: {
						default: null,
						parseHTML: () => null,
						renderHTML: (attributes) =>
							typeof attributes.href === 'string' ? { title: attributes.href } : {},
					},
				}
			},
		}),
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

declare module '@tiptap/core' {
	interface Commands<ReturnType> {
		strike: {
			/** Strikes the selection through, or takes the line off when it is all struck. */
			toggleStrike: () => ReturnType
		}
	}
}

/**
 * The strikethrough (text-marks, design D4): a local mark with no keyboard shortcut (Cmd/Ctrl+Shift+S
 * is Save As, Cmd/Ctrl+Shift+X is Export) and no input or paste rule, so that `~~x~~` typed stays
 * text. It reads `s`, `del`, `strike` and a line-through style, which a paste inside a text gives.
 */
const Strike = Mark.create({
	name: 'strike',
	parseHTML() {
		return [
			{ tag: 's' },
			{ tag: 'del' },
			{ tag: 'strike' },
			{
				style: 'text-decoration',
				consuming: false,
				getAttrs: (style) => (String(style).includes('line-through') ? {} : false),
			},
		]
	},
	renderHTML({ HTMLAttributes }) {
		return ['s', mergeAttributes(HTMLAttributes), 0]
	},
	addCommands() {
		return {
			toggleStrike:
				() =>
				({ commands }) =>
					commands.toggleMark(this.name),
		}
	},
})

/** What the conversion of a paste needs from the core. */
export type PasteCodec = Pick<TextCodec, 'pastedPlain' | 'isMarkedCopy'>

/** The attribute the editor writes on the HTML it copies, so that its own copy is known again. */
const OWN_COPY = 'data-ttufx-text'

/**
 * The serializer of the editor's copy: the one of the schema, with the mark of the editor on every
 * element at the top of the copied HTML (paste-markdown, design D7).
 */
function markedSerializer(schema: Schema): DOMSerializer {
	const base = DOMSerializer.fromSchema(schema)
	const serializer = new DOMSerializer(base.nodes, base.marks)
	const serialize = serializer.serializeFragment.bind(serializer)
	serializer.serializeFragment = (fragment, options, target) => {
		const out = serialize(fragment, options, target)
		for (const child of Array.from(out.childNodes))
			if (child.nodeType === 1) (child as Element).setAttribute(OWN_COPY, '')
		return out
	}
	return serializer
}

/** True when an HTML is a copy made inside an open text of this application (read inertly). */
function isOwnCopy(html: string): boolean {
	if (!html.includes(OWN_COPY)) return false
	const doc = new DOMParser().parseFromString(html, 'text/html')
	return doc.querySelector(`[${OWN_COPY}]`) !== null
}

/**
 * A paste into an open text converted like a paste on the board (paste-markdown, design D6): the
 * same choice of the source and the same conversions (`pastedStructure`), every paragraph given
 * the alignment of a new paragraph of the text, inserted as one step of the editor's history and
 * without the marks of the caret. The editor's own copy and a copy of shapes keep the editor's
 * own paste.
 */
function pasteConvert(align: Align, codec: PasteCodec): AnyExtension {
	return Extension.create({
		name: 'pasteConvert',
		addProseMirrorPlugins() {
			return [
				new Plugin({
					props: {
						clipboardSerializer: markedSerializer(this.editor.schema),
						handlePaste: (view, event) => {
							const data = event.clipboardData
							if (!data) return false
							const html = data.getData('text/html')
							const text = data.getData('text/plain')
							if (isOwnCopy(html) || codec.isMarkedCopy(text)) return false
							const structure = pastedStructure(text, html, codec)
							if (!structure) return true
							const paragraphs = structure.text.paragraphs.map((p) => ({ ...p, align }))
							const doc = Node.fromJSON(view.state.schema, toDoc({ paragraphs }, align))
							const tr = closeHistory(view.state.tr)
								.replaceSelection(Slice.maxOpen(doc.content))
								.setMeta('paste', true)
								.setMeta('uiEvent', 'paste')
							view.dispatch(tr.scrollIntoView())
							return true
						},
					},
				}),
			]
		},
	})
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

/** A text on one line: a line feed, with the spaces around it, becomes one space. */
export function singleLine(text: string): string {
	return text.replace(/\s*[\r\n]+\s*/g, ' ')
}

/**
 * The extensions of a plain text (avatar-smileys, design D4): the name of an avatar. A document of
 * paragraphs of text and nothing else: no mark, no block, no alignment, so that what is typed
 * stays as typed. Enter ends the edit (`onEnter`) instead of starting a line, and a pasted line
 * feed becomes a space.
 */
export function plainExtensions(onEnter: () => void): AnyExtension[] {
	return [
		Document,
		Paragraph,
		Text,
		UndoRedo,
		Extension.create({
			name: 'singleLine',
			// Before the keymap of the editor, whose Enter splits the paragraph.
			priority: 1000,
			addProseMirrorPlugins() {
				return [
					new Plugin({
						props: {
							// Enter (with or without Shift) ends the edit. The key stops here: it must not reach
							// the board, whose Enter would open the shape that has just been closed.
							handleKeyDown: (_view, event) => {
								if (event.key !== 'Enter') return false
								event.preventDefault()
								event.stopPropagation()
								onEnter()
								return true
							},
							transformPastedText: singleLine,
						},
					}),
				]
			},
		}),
	]
}
