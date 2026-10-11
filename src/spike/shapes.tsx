import {
	BaseBoxShapeUtil,
	BaseFrameLikeShapeUtil,
	Ellipse2d,
	type Geometry2d,
	HTMLContainer,
	Rectangle2d,
	resizeBox,
	SVGContainer,
	T,
	type TLBaseShape,
	type TLResizeInfo,
	type TLShape,
	type Vec,
} from 'tldraw'
import { SpikePostitUtil } from './postit'
import { BASE_TYPE } from './world'

declare module 'tldraw' {
	interface TLGlobalShapePropsMap {
		'spike-base': { w: number; h: number }
		'spike-forum': { w: number; h: number }
		'spike-turf': { w: number; h: number }
		'spike-crew': { w: number; h: number }
	}
}

export type SpikeBaseShape = TLBaseShape<'spike-base', { w: number; h: number }>
export type SpikeBoxShape = TLBaseShape<
	'spike-forum' | 'spike-turf' | 'spike-crew',
	{ w: number; h: number }
>

const boxProps = { w: T.number, h: T.number }

/**
 * Placeholder Base: an ellipse outline with no fill that receives children and never
 * clips them (L3: members overhang the outline).
 */
export class SpikeBaseUtil extends BaseFrameLikeShapeUtil<SpikeBaseShape> {
	static override type = BASE_TYPE
	static override props = boxProps

	override getDefaultProps() {
		return { w: 240, h: 240 }
	}

	override getGeometry(shape: SpikeBaseShape): Geometry2d {
		return new Ellipse2d({ width: shape.props.w, height: shape.props.h, isFilled: false })
	}

	// A Base never clips its members.
	override getClipPath(): Vec[] | undefined {
		return undefined
	}

	override shouldClipChild(): boolean {
		return false
	}

	// Members are repositioned when the Base is resized, see SpikeMemberUtil.onResize.
	override canResizeChildren(): boolean {
		return true
	}

	// Nesting a Base in a Base is a later shape change, not part of the spike.
	override canReceiveNewChildrenOfType(shape: SpikeBaseShape, type: TLShape['type']): boolean {
		return type !== BASE_TYPE && !shape.isLocked
	}

	override component(shape: SpikeBaseShape) {
		const { w, h } = shape.props
		return (
			<SVGContainer>
				<ellipse
					cx={w / 2}
					cy={h / 2}
					rx={w / 2}
					ry={h / 2}
					fill="none"
					stroke="#000"
					strokeWidth={3}
				/>
			</SVGContainer>
		)
	}

	override getIndicatorPath(shape: SpikeBaseShape): Path2D {
		const path = new Path2D()
		path.ellipse(
			shape.props.w / 2,
			shape.props.h / 2,
			shape.props.w / 2,
			shape.props.h / 2,
			0,
			0,
			Math.PI * 2,
		)
		return path
	}
}

abstract class SpikeMemberUtil extends BaseBoxShapeUtil<SpikeBoxShape> {
	static override props = boxProps

	override getDefaultProps() {
		return { w: 120, h: 40 }
	}

	override getGeometry(shape: SpikeBoxShape): Geometry2d {
		return new Rectangle2d({ width: shape.props.w, height: shape.props.h, isFilled: true })
	}

	/**
	 * A member keeps its size when its Base is resized: only its position follows, which
	 * the engine does for a shape whose resize returns nothing. Resized on its own, a
	 * member is a plain box.
	 */
	override onResize(shape: SpikeBoxShape, info: TLResizeInfo<SpikeBoxShape>) {
		const resizedWithItsBase = this.editor.getSelectedShapeIds().includes(shape.parentId as never)
		if (resizedWithItsBase) return undefined
		return resizeBox(shape, info)
	}

	abstract readonly fill: string
	abstract readonly stroke: string

	override component(shape: SpikeBoxShape) {
		return (
			<HTMLContainer>
				<div
					style={{
						width: shape.props.w,
						height: shape.props.h,
						background: this.fill,
						border: `3px solid ${this.stroke}`,
						boxSizing: 'border-box',
						borderRadius: 6,
					}}
				/>
			</HTMLContainer>
		)
	}

	override getIndicatorPath(shape: SpikeBoxShape): Path2D {
		const path = new Path2D()
		path.rect(0, 0, shape.props.w, shape.props.h)
		return path
	}
}

export class SpikeForumUtil extends SpikeMemberUtil {
	static override type = 'spike-forum' as const
	readonly fill = '#ffffff'
	readonly stroke = '#bbe4fd'
}

export class SpikeTurfUtil extends SpikeMemberUtil {
	static override type = 'spike-turf' as const
	readonly fill = '#d9d9d9'
	readonly stroke = '#bfbfbf'
}

export class SpikeCrewUtil extends SpikeMemberUtil {
	static override type = 'spike-crew' as const
	readonly fill = '#fad45a'
	readonly stroke = '#000000'
}

export const spikeShapeUtils = [
	SpikeBaseUtil,
	SpikeForumUtil,
	SpikeTurfUtil,
	SpikeCrewUtil,
	SpikePostitUtil,
]
