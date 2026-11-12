import type { View } from './fit'

/**
 * The highlighter of the presentation (change `presentation-mode`, design D8): strokes kept in the
 * page only, in document units, on the page of the slide they were drawn on. Never sent to the
 * gateway: not in the document, the history, the file, the clipboard or an export.
 */

/** The yellow of the strokes, the opacity of their group and their width in screen pixels. */
export const HIGHLIGHTER_COLOR = '#ffe14d'
export const HIGHLIGHTER_OPACITY = 0.45
export const HIGHLIGHTER_WIDTH = 18

/** A stroke: its page, its width and its points, in document units. */
export interface Stroke {
	pageId: string
	width: number
	points: { x: number; y: number }[]
}

/** The path of a stroke: a line through its points; one point is a round dot (`M p L p`). */
export function strokePath(stroke: Stroke): string {
	const [first, ...rest] = stroke.points
	if (!first) return ''
	const line = (rest.length > 0 ? rest : [first]).map((p) => `L${p.x} ${p.y}`).join(' ')
	return `M${first.x} ${first.y} ${line}`
}

/** A screen point mapped to the document through a view. */
function toDocument(p: { x: number; y: number }, view: View): { x: number; y: number } {
	return { x: view.x + p.x / view.zoom, y: view.y + p.y / view.zoom }
}

export class Highlighter {
	private readonly strokes: Stroke[] = []
	/** The stroke the pointer is drawing, between a press and its release. */
	private current: Stroke | null = null

	/** A press starts a stroke, 18 screen pixels wide at the zoom of the slide. */
	begin(pageId: string, screen: { x: number; y: number }, view: View): void {
		this.current = {
			pageId,
			width: HIGHLIGHTER_WIDTH / view.zoom,
			points: [toDocument(screen, view)],
		}
		this.strokes.push(this.current)
	}

	/** A move extends the stroke being drawn; with none, it draws nothing. */
	extend(screen: { x: number; y: number }, view: View): void {
		this.current?.points.push(toDocument(screen, view))
	}

	end(): void {
		this.current = null
	}

	/** Erases every stroke, of every page. */
	erase(): void {
		this.strokes.length = 0
		this.current = null
	}

	/** The strokes of a page, in the order they were drawn. */
	strokesOn(pageId: string): Stroke[] {
		return this.strokes.filter((s) => s.pageId === pageId)
	}

	count(): number {
		return this.strokes.length
	}
}
