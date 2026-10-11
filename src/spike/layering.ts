import { type Editor, getIndexBetween, type TLShape, type TLShapeId } from 'tldraw'
import { isReplaying } from './replay'
import { BASE_TYPE } from './world'

/**
 * Back-to-front rank of a member type, from the layering order L in
 * `unfix/02-lire-le-schema.md` §4.1. Types without a rank are left where the engine put them.
 */
const RANK: Record<string, number> = {
	'spike-forum': 0,
	'spike-turf': 1,
	'spike-crew': 2,
	'spike-postit': 3,
}

function parentBase(editor: Editor, shape: TLShape): TLShape | undefined {
	const parent = editor.getShape(shape.parentId as TLShapeId)
	return parent?.type === BASE_TYPE ? parent : undefined
}

/**
 * Inserts the shape among its siblings at the slot of its rank. Applied at creation and
 * at re-parenting only, never continuously, so that arrange commands are never undone.
 */
export function placeByRank(editor: Editor, shape: TLShape): void {
	const rank = RANK[shape.type]
	if (rank === undefined || !parentBase(editor, shape)) return

	const siblings = editor
		.getSortedChildIdsForParent(shape.parentId)
		.filter((id) => id !== shape.id)
		.map((id) => editor.getShape(id))
		.filter((s): s is TLShape => !!s)

	let lower: TLShape | undefined
	let upper: TLShape | undefined
	for (const s of siblings) {
		const r = RANK[s.type]
		if (r !== undefined && r <= rank) lower = s
		else if (r !== undefined && r > rank && !upper) upper = s
	}
	if (lower && upper && lower.index >= upper.index) return

	// Default: just after the last sibling of a lower or equal rank; below the first of a
	// higher rank. Siblings without a rank do not take part.
	const index = getIndexBetween(lower?.index, upper?.index)
	if (index === shape.index) return
	editor.updateShape({ id: shape.id, type: shape.type, index } as never)
}

export function registerLayering(editor: Editor): () => void {
	const offCreate = editor.sideEffects.registerAfterCreateHandler('shape', (shape, source) => {
		if (source !== 'user' || isReplaying(editor)) return
		placeByRank(editor, shape)
	})
	const offChange = editor.sideEffects.registerAfterChangeHandler('shape', (prev, next, source) => {
		if (source !== 'user' || isReplaying(editor)) return
		if (prev.parentId !== next.parentId) placeByRank(editor, next)
	})
	return () => {
		offCreate()
		offChange()
	}
}
