import { Extension } from '@tiptap/core'
import type { EditorState } from '@tiptap/pm/state'
import { TextSelection } from '@tiptap/pm/state'
import type { Block } from '../../core-pkg/board'

/**
 * The kind of block of a paragraph: plain, a heading of level 1 to 3, or a bullet item. They
 * exclude each other (the format has one `block` per paragraph), so a command that gives one takes
 * away the other: a heading made a bullet is no longer a heading.
 */

declare module '@tiptap/core' {
	interface Commands<ReturnType> {
		blocks: {
			/**
			 * Gives the block to every paragraph the selection touches. When they all have it
			 * already, they all become plain paragraphs.
			 */
			setBlock: (block: Block) => ReturnType
		}
	}
}

interface Touched {
	/** Position before the text block. */
	pos: number
	block: Block
}

/** The text blocks the selection touches, in document order, with the block each one is. */
export function touchedBlocks(state: EditorState): Touched[] {
	const { from, to } = state.selection
	const found: Touched[] = []
	state.doc.nodesBetween(from, to, (node, pos, parent) => {
		if (!node.isTextblock) return
		let block: Block = 'plain'
		if (parent?.type.name === 'listItem') block = 'bullet'
		else if (node.type.name === 'heading') {
			const level = Number(node.attrs.level)
			block = level === 1 ? 'h1' : level === 2 ? 'h2' : level === 3 ? 'h3' : 'plain'
		}
		found.push({ pos, block })
	})
	return found
}

/** The block all the touched paragraphs share, or `null` when they differ. */
export function commonBlock(state: EditorState): Block | null {
	const blocks = touchedBlocks(state)
	const first = blocks[0]?.block
	return first !== undefined && blocks.every((b) => b.block === first) ? first : null
}

/** The alignment all the touched paragraphs share, or `null` when they differ. */
export function commonAlign(state: EditorState): 'left' | 'center' | 'right' | null {
	const found = new Set<string>()
	const { from, to } = state.selection
	state.doc.nodesBetween(from, to, (node) => {
		if (node.isTextblock) found.add(String(node.attrs.textAlign ?? 'left'))
	})
	const [only] = [...found]
	return found.size === 1 && (only === 'left' || only === 'center' || only === 'right')
		? only
		: null
}

const LEVELS = { h1: 1, h2: 2, h3: 3 } as const

export const Blocks = Extension.create({
	name: 'blocks',

	addCommands() {
		return {
			setBlock:
				(block) =>
				({ state, tr, chain }) => {
					const touched = touchedBlocks(state)
					if (touched.length === 0) return false
					const goal: Block = touched.every((t) => t.block === block) ? 'plain' : block
					const { from, to } = state.selection
					const steps = tr.steps.length
					let run = chain()
					// From the last block to the first, so that what is done to one does not move the
					// positions of the ones before it.
					for (const t of [...touched].reverse()) {
						if (t.block === goal) continue
						run = run.setTextSelection(t.pos + 1)
						if (t.block === 'bullet') run = run.liftListItem('listItem')
						if (goal === 'bullet') run = run.setNode('paragraph').wrapInList('bulletList')
						else if (goal !== 'plain') run = run.setNode('heading', { level: LEVELS[goal] })
						else run = run.setNode('paragraph')
					}
					const done = run.run()
					if (!done) return false
					// The selection stays on the same text.
					const map = tr.mapping.slice(steps)
					const doc = tr.doc
					const clamp = (n: number) => Math.max(1, Math.min(n, doc.content.size - 1))
					tr.setSelection(TextSelection.create(doc, clamp(map.map(from)), clamp(map.map(to))))
					return true
				},
		}
	},

	addKeyboardShortcuts() {
		return {
			'Mod-Alt-1': () => this.editor.commands.setBlock('h1'),
			'Mod-Alt-2': () => this.editor.commands.setBlock('h2'),
			'Mod-Alt-3': () => this.editor.commands.setBlock('h3'),
			'Mod-Shift-8': () => this.editor.commands.setBlock('bullet'),
		}
	},
})
