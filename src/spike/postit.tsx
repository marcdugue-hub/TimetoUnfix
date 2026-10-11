import { useMemo } from 'react'
import {
	createShapeId,
	type Geometry2d,
	HTMLContainer,
	Rectangle2d,
	RichTextLabel,
	renderHtmlFromRichTextForMeasurement,
	resizeBox,
	richTextValidator,
	ShapeUtil,
	StateNode,
	startEditingShapeWithRichText,
	T,
	type TLBaseShape,
	type TLResizeInfo,
	type TLRichText,
	toRichText,
	useEditor,
	useValue,
} from 'tldraw'

declare module 'tldraw' {
	interface TLGlobalShapePropsMap {
		'spike-postit': { w: number; h: number; richText: TLRichText }
	}
}

export type SpikePostitShape = TLBaseShape<
	'spike-postit',
	{ w: number; h: number; richText: TLRichText }
>

/** Font size range of the auto-fit, in px. Tuned by the spike, see the findings. */
export const MIN_FONT_SIZE = 8
export const MAX_FONT_SIZE = 72
const PADDING = 12
const LINE_HEIGHT = 1.3
const FONT_FAMILY = 'Inter, system-ui, -apple-system, "Segoe UI", sans-serif'
const MIN_SIZE = 60

/**
 * Largest font size in [MIN_FONT_SIZE, MAX_FONT_SIZE] at which the text fits the box,
 * found by bisection on whole pixels with the engine's hidden measuring element. Derived,
 * never stored: it would only add noise to the history.
 */
export function fitFontSize(
	measure: (
		html: string,
		fontSize: number,
		maxWidth: number,
	) => { w: number; h: number; scrollWidth: number },
	html: string,
	w: number,
	h: number,
): number {
	const availableW = Math.max(1, w - PADDING * 2)
	const availableH = Math.max(1, h - PADDING * 2)
	const fits = (size: number): boolean => {
		const m = measure(html, size, availableW)
		return m.h <= availableH && Math.max(m.w, m.scrollWidth) <= availableW + 0.5
	}
	if (fits(MAX_FONT_SIZE)) return MAX_FONT_SIZE
	let lo = MIN_FONT_SIZE
	let hi = MAX_FONT_SIZE
	// Invariant: `lo` is the answer when nothing larger fits; `hi` never fits.
	while (hi - lo > 1) {
		const mid = Math.floor((lo + hi) / 2)
		if (fits(mid)) lo = mid
		else hi = mid
	}
	return lo
}

export class SpikePostitUtil extends ShapeUtil<SpikePostitShape> {
	static override type = 'spike-postit' as const
	static override props = {
		w: T.number,
		h: T.number,
		richText: richTextValidator,
	}

	override getDefaultProps() {
		return { w: 200, h: 200, richText: toRichText('') }
	}

	override getGeometry(shape: SpikePostitShape): Geometry2d {
		return new Rectangle2d({ width: shape.props.w, height: shape.props.h, isFilled: true })
	}

	override canEdit(): boolean {
		return true
	}

	override onResize(shape: SpikePostitShape, info: TLResizeInfo<SpikePostitShape>) {
		return resizeBox(shape, info, { minWidth: MIN_SIZE, minHeight: MIN_SIZE })
	}

	override component(shape: SpikePostitShape) {
		return <PostitBody shape={shape} />
	}

	override getIndicatorPath(shape: SpikePostitShape): Path2D {
		const path = new Path2D()
		path.rect(0, 0, shape.props.w, shape.props.h)
		return path
	}
}

function PostitBody({ shape }: { shape: SpikePostitShape }) {
	const editor = useEditor()
	const { w, h, richText } = shape.props
	const isSelected = useValue('selected', () => editor.getSelectedShapeIds().includes(shape.id), [
		editor,
		shape.id,
	])
	const fontSize = useMemo(() => {
		const html = renderHtmlFromRichTextForMeasurement(editor, richText)
		return fitFontSize(
			(content, size, maxWidth) =>
				editor.textMeasure.measureHtml(content, {
					fontStyle: 'normal',
					fontWeight: 'normal',
					fontFamily: FONT_FAMILY,
					fontSize: size,
					lineHeight: LINE_HEIGHT,
					maxWidth,
					padding: '0px',
					measureScrollWidth: true,
				}),
			html,
			w,
			h,
		)
	}, [editor, richText, w, h])

	return (
		<HTMLContainer>
			<div
				data-postit={shape.id}
				data-fontsize={fontSize}
				style={{
					width: w,
					height: h,
					boxSizing: 'border-box',
					background: '#fff2a8',
					boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
					overflow: 'hidden',
				}}
			>
				<RichTextLabel
					shapeId={shape.id}
					type="spike-postit"
					richText={richText}
					fontFamily={FONT_FAMILY}
					fontSize={fontSize}
					lineHeight={LINE_HEIGHT}
					textAlign="start"
					verticalAlign="middle"
					wrap
					labelColor="#1d1d1d"
					isSelected={isSelected}
					padding={PADDING}
					showTextOutline={false}
				/>
			</div>
		</HTMLContainer>
	)
}

/** Click to create a post-it and start typing in it. */
export class SpikePostitTool extends StateNode {
	static override id = 'spike-postit'

	override onEnter() {
		this.editor.setCursor({ type: 'cross', rotation: 0 })
	}

	override onPointerDown() {
		const { editor } = this
		const point = editor.inputs.getOriginPagePoint()
		const id = createShapeId()
		editor.markHistoryStoppingPoint('creating spike-postit')
		editor.createShape({
			id,
			type: 'spike-postit',
			x: point.x - 100,
			y: point.y - 100,
		})
		editor.select(id)
		startEditingShapeWithRichText(editor, id)
	}
}
