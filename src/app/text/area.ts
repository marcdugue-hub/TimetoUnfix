import type { TextSpec } from './fit'

export interface Area {
	x: number
	y: number
	w: number
	h: number
}

/**
 * The rectangle of the text of a shape, in the document units of the shape (its origin is the
 * corner of the box). The scene draws the text in it, the editor is placed over it and the fit
 * reads its size, so that the three agree. A text inside its shape takes the box less the insets
 * of its kind (the pictogram stays outside); a text below its shape (the name of an avatar) takes
 * a line of the width the kind gives, centered on the box, starting `gap` under it
 * (avatar-smileys, design D4).
 */
export function textArea(spec: TextSpec, w: number, h: number): Area {
	if (spec.placement.type === 'below') {
		const { gap, width } = spec.placement
		return { x: (w - width) / 2, y: h + gap, w: width, h: spec.lineHeight * spec.maxFont }
	}
	const { top, right, bottom, left } = spec.area
	return { x: left, y: top, w: Math.max(0, w - left - right), h: Math.max(0, h - top - bottom) }
}
