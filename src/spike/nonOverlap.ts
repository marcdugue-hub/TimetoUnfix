import type { Editor, TLShape, TLShapeId, TLShapePartial } from 'tldraw'
import { isReplaying } from './replay'
import { contactFraction, interpolate, type Node, separationOffset, type World } from './world'

/** Key of the setting in the document record `meta`. Absent means enabled. */
export const NON_OVERLAP_KEY = 'baseNonOverlap'

export function isNonOverlapEnabled(editor: Editor): boolean {
	return editor.getDocumentSettings().meta[NON_OVERLAP_KEY] !== false
}

export function setNonOverlapEnabled(editor: Editor, enabled: boolean): void {
	// `updateDocumentSettings` writes with history ignored: not an undo step.
	editor.updateDocumentSettings({
		meta: { ...editor.getDocumentSettings().meta, [NON_OVERLAP_KEY]: enabled },
	})
}

function nodeOf(shape: TLShape): Node {
	const props = shape.props as Record<string, unknown>
	const w = typeof props.w === 'number' ? props.w : 0
	const h = typeof props.h === 'number' ? props.h : 0
	return {
		id: shape.id,
		parentId: shape.parentId.startsWith('shape:') ? shape.parentId : null,
		type: shape.type,
		x: shape.x,
		y: shape.y,
		rotation: shape.rotation,
		w,
		h,
	}
}

function readWorld(editor: Editor): World {
	const world: World = new Map()
	for (const shape of editor.getCurrentPageShapes()) world.set(shape.id, nodeOf(shape))
	return world
}

let bypassDepth = 0

/** Runs `fn` with the rule suspended: fixtures and imports, never user gestures. */
export function withoutNonOverlap<T>(fn: () => T): T {
	bypassDepth++
	try {
		return fn()
	} finally {
		bypassDepth--
	}
}

/**
 * Enforces the Base non-overlap rule at the end of every store operation.
 *
 * An operation is one atomic change of the store: one pointer move of a gesture, one
 * paste. Everything the operation changed is interpolated with one fraction, found by
 * bisection, so the result is the last position without contact and a selection stops as
 * one rigid body. New content that would overlap is moved away instead.
 *
 * Nothing is read from the pointer: any operation is covered, and the gesture's undo
 * step is unchanged because the correction happens inside the same operation.
 */
export function registerNonOverlap(editor: Editor): () => void {
	const before = new Map<TLShapeId, TLShape>()
	const created = new Set<TLShapeId>()
	const ours = new WeakSet<object>()

	const inactive = (): boolean =>
		bypassDepth > 0 || isReplaying(editor) || !isNonOverlapEnabled(editor)

	const offAfterCreate = editor.sideEffects.registerAfterCreateHandler('shape', (shape, source) => {
		if (source !== 'user' || ours.has(shape) || inactive()) return
		created.add(shape.id)
	})

	const offAfterChange = editor.sideEffects.registerAfterChangeHandler(
		'shape',
		(prev, next, source) => {
			if (source !== 'user' || ours.has(next) || inactive()) return
			if (!before.has(next.id)) before.set(next.id, prev)
		},
	)

	const write = (partials: TLShapePartial[]): void => {
		if (partials.length === 0) return
		editor.updateShapes(partials)
		for (const p of partials) {
			const record = editor.getShape(p.id)
			if (record) ours.add(record)
		}
	}

	const offComplete = editor.sideEffects.registerOperationCompleteHandler(() => {
		if (before.size === 0 && created.size === 0) return
		const changed = new Map(before)
		const added = new Set(created)
		before.clear()
		created.clear()
		if (inactive()) return

		if (added.size > 0) {
			const world = readWorld(editor)
			const offset = separationOffset(world, added as Set<string>)
			if (offset) {
				const roots = [...added]
					.map((id) => editor.getShape(id))
					.filter((s): s is TLShape => !!s && !added.has(s.parentId as TLShapeId))
				write(
					roots.map(
						(s) =>
							({
								id: s.id,
								type: s.type,
								x: s.x + offset.dx,
								y: s.y + offset.dy,
							}) as TLShapePartial,
					),
				)
			}
		}

		const w1 = readWorld(editor)
		const w0: World = new Map(w1)
		for (const [id, prev] of changed) {
			if (!added.has(id) && w1.has(id)) w0.set(id, nodeOf(prev))
		}
		const t = contactFraction(w0, w1)
		if (t >= 1) return

		const partials: TLShapePartial[] = []
		for (const [id, prev] of changed) {
			const after = w1.get(id)
			const start = w0.get(id)
			if (added.has(id) || !after || !start || prev.parentId !== editor.getShape(id)?.parentId) {
				continue
			}
			const at = interpolate(start, after, t)
			const shape = editor.getShape(id)
			if (!shape) continue
			const props = shape.props as Record<string, unknown>
			const partial: Record<string, unknown> = {
				id,
				type: shape.type,
				x: at.x,
				y: at.y,
				rotation: at.rotation,
			}
			if (typeof props.w === 'number' && typeof props.h === 'number') {
				partial.props = { w: at.w, h: at.h }
			}
			partials.push(partial as TLShapePartial)
		}
		write(partials)
	})

	return () => {
		offAfterCreate()
		offAfterChange()
		offComplete()
	}
}
