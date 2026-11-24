import { Editor } from '@tiptap/core'
import { Selection } from '@tiptap/pm/state'
import type { Camera, VerticalAlign } from '../../core-pkg/board'
import { type StoredBox, textArea } from './area'
import { fromDoc, toDoc } from './convert'
import { plainExtensions, textExtensions } from './extensions'
import type { TextSpec } from './fit'
import { fontStack } from './fonts'
import type { TextCodec, TextLayout } from './layout'
import { exactText } from './spec'

/** The box of the shape being edited, in document units. */
export interface EditBox {
	id: string
	x: number
	y: number
	w: number
	h: number
	/** The text box the user gave the shape, or nothing for the default area of its kind. */
	textBox?: StoredBox
	/** The angle of the shape in degrees, clockwise: the editor is turned with it (spec `rotation`). */
	angle?: number
	/**
	 * The point of the label of a connector, in document units: the editor of a text placed on a
	 * line is centred on it and grows from it (connector-label, design D8).
	 */
	centre?: { x: number; y: number }
}

export interface Committed {
	/** The text of the shape in its canonical form, as the core writes it. */
	text: string
	/** The height the text needs at the smallest font size, at the width of the shape. */
	minHeight: number
}

/**
 * The text editor over a shape (rich-post-it, design D6): one TipTap instance in an absolutely
 * positioned element that has the document size of the shape and a `scale(zoom)` placed from the
 * camera, so that it matches the drawn shape at every zoom. The element is created, focused and
 * filled in the task that opens it, so that the keys typed next are not lost.
 */
export class TextOverlay {
	private element: HTMLDivElement | null = null
	private editor: Editor | null = null
	private box: EditBox | null = null
	private spec: TextSpec | null = null
	private height = 0
	/** The font key of the open shape, or none for the system font (`text-style`, design D4). */
	private font: string | undefined
	/** The text colour of the open shape, or none for the colour of its kind. */
	private color: string | undefined
	/** The vertical alignment of the open label (effective), or none for a kind that has none. */
	private align: VerticalAlign | undefined
	/** Told the height the open text needs after a change of font or colour. */
	private onChange: ((height: number) => void) | null = null

	constructor(
		private readonly parent: HTMLElement,
		private readonly layout: TextLayout,
		private readonly codec: TextCodec,
		/** The wheel keeps moving the camera over an open shape. */
		private readonly onWheel: (e: WheelEvent) => void,
		/** A press with the accelerator key on a link of the open text. */
		private readonly onPress: (e: PointerEvent) => void,
		/** Enter in a plain text (the name of an avatar) ends the edit. */
		private readonly onEnter: () => void,
	) {}

	get id(): string | null {
		return this.box?.id ?? null
	}

	/**
	 * The height the open shape is drawn with: the document's, or the one its text needs. An auto
	 * free text takes the exact height, smaller or larger; a fitted text and a Post-it only grow.
	 */
	get drawnHeight(): number {
		if (!this.spec?.grow) return this.box?.h ?? 0
		return exactText(this.spec) ? this.height : Math.max(this.box?.h ?? 0, this.height)
	}

	/** True while the open text is plain: no formatting toolbar is shown for it. */
	get plain(): boolean {
		return this.spec?.plain === true
	}

	/**
	 * The size of the open editor of a label on a line, in document units, or null for any other
	 * text: the line is cut behind it (connector-label, design D8).
	 */
	labelSize(): { w: number; h: number } | null {
		const { element, spec } = this
		if (!element || spec?.placement.type !== 'onLine') return null
		return { w: element.offsetWidth, h: element.offsetHeight }
	}

	/** The editor of the open shape, for the toolbar. */
	get current(): Editor | null {
		return this.editor
	}

	/**
	 * Opens the editor over a shape with its text. `onChange` is told the height the open text
	 * needs, every time the text changes (and once at the start).
	 */
	open(
		box: EditBox,
		text: string,
		spec: TextSpec,
		camera: Camera,
		onChange: (height: number) => void,
		font?: string,
		color?: string,
		align?: VerticalAlign,
	): void {
		this.close()
		this.box = box
		this.spec = spec
		this.font = font
		this.color = color
		this.align = align
		this.onChange = onChange
		const element = document.createElement('div')
		element.setAttribute('data-testid', 'text-editor')
		element.setAttribute('data-text-ui', '')
		element.style.cssText =
			'position:absolute;left:0;top:0;transform-origin:0 0;z-index:5;overflow:visible'
		element.addEventListener('wheel', this.onWheel, { passive: false })
		element.addEventListener('pointerdown', this.onPress)
		this.parent.append(element)
		this.element = element
		this.editor = new Editor({
			element,
			extensions: spec.plain
				? plainExtensions(this.onEnter)
				: textExtensions(spec.align, { codec: this.codec }),
			content: toDoc(this.codec.read(text), spec.align),
			editorProps: {
				attributes: {
					class: 'rich-text',
					'data-testid': 'text-editor-input',
				},
			},
			onUpdate: () => onChange(this.refit()),
		})
		this.place(box, camera)
		// The focus is given here, in the task that mounts the editor: `commands.focus` waits for
		// an animation frame, and the keys typed right after would be lost (probe of group 1).
		this.editor.view.focus()
		const end = Selection.atEnd(this.editor.state.doc)
		this.editor.view.dispatch(this.editor.state.tr.setSelection(end))
		onChange(this.refit())
	}

	/**
	 * Puts the editor over the text area of the shape again, after a move of the camera or a change
	 * of the shape. The area is the box less the insets of the kind, so that the editor, the drawn
	 * text and the fit agree (design D6).
	 */
	place(box: EditBox, camera: Camera): void {
		const element = this.element
		if (!element) return
		this.box = box
		const placement = this.spec?.placement
		if (placement?.type === 'onLine') {
			// A label on a line is centred on its point, horizontal, as wide as its text up to the
			// maximum width of its kind, at the zoom of the board (connector-label, design D8).
			const at = box.centre ?? { x: box.x + box.w / 2, y: box.y + box.h / 2 }
			element.style.transformOrigin = '0 0'
			element.style.left = `${(at.x - camera.x) * camera.zoom}px`
			element.style.top = `${(at.y - camera.y) * camera.zoom}px`
			element.style.width = 'max-content'
			element.style.minWidth = '2px'
			element.style.maxWidth = `${placement.maxWidth}px`
			element.style.height = 'auto'
			element.style.transform = `scale(${camera.zoom}) translate(-50%, -50%)`
			return
		}
		const area = this.spec ? textArea(this.spec, box.w, this.drawnHeight, box.textBox) : null
		const left = area?.x ?? 0
		const top = area?.y ?? 0
		// The area is placed and turned exactly as the drawing does it: the scene translates the
		// group to the origin and rotates it by the angle, so the element starts at the turned
		// position of the top-left corner of the area and is scaled then turned about it. At 0
		// degrees this is the placement of an upright text, unchanged (design D8).
		const t = ((box.angle ?? 0) * Math.PI) / 180
		const cos = Math.cos(t)
		const sin = Math.sin(t)
		const x = box.x + left * cos - top * sin
		const y = box.y + left * sin + top * cos
		element.style.transformOrigin = '0 0'
		element.style.left = `${(x - camera.x) * camera.zoom}px`
		element.style.top = `${(y - camera.y) * camera.zoom}px`
		element.style.width = `${area?.w ?? box.w}px`
		element.style.height = `${area?.h ?? this.drawnHeight}px`
		element.style.transform = `scale(${camera.zoom}) rotate(${box.angle ?? 0}deg)`
	}

	/**
	 * Gives the open text the font and the colour of its shape, chosen from the text toolbar while
	 * it is open (`text-style`, design D4): the editor is drawn again and fitted in the same task.
	 */
	restyle(
		font: string | undefined,
		color: string | undefined,
		align: VerticalAlign | undefined,
		spec?: TextSpec,
	): void {
		// The range of the spec changes with an imposed size (change `text-size`).
		const sized =
			spec !== undefined &&
			this.spec !== null &&
			(spec.minFont !== this.spec.minFont || spec.maxFont !== this.spec.maxFont)
		if (this.font === font && this.color === color && this.align === align && !sized) return
		this.font = font
		this.color = color
		this.align = align
		if (sized && spec) this.spec = spec
		const { element } = this
		if (!element) return
		this.onChange?.(this.refit())
	}

	/** The text as the editor holds it now, as the core writes it, and the height it needs. */
	commit(): Committed {
		const { editor, box, spec } = this
		if (!editor || !box || !spec) return { text: '', minHeight: 0 }
		const text = this.codec.write(fromDoc(editor.getJSON()))
		// Only a text that grows its shape reports a height; the core ignores it for a label.
		const minHeight = spec.grow
			? this.layout.needed(
					spec,
					text,
					textArea(spec, box.w, box.h, box.textBox).w,
					fontStack(this.font),
				)
			: 0
		return { text, minHeight }
	}

	close(): void {
		this.editor?.destroy()
		this.element?.remove()
		this.editor = null
		this.element = null
		this.box = null
		this.spec = null
		this.height = 0
		this.font = undefined
		this.color = undefined
		this.align = undefined
		this.onChange = null
	}

	/**
	 * Fits the font to the text being typed and sizes the editor to what the text needs. It runs
	 * in the transaction itself, before the browser paints, so that no intermediate size is drawn.
	 * Returns the height the open text needs (the shape grows to it while the user types).
	 */
	private refit(): number {
		const { editor, box, spec, element } = this
		if (!editor || !box || !spec || !element) return 0
		const text = this.codec.write(fromDoc(editor.getJSON()))
		const area = textArea(spec, box.w, box.h, box.textBox)
		const stack = fontStack(this.font)
		const size = this.layout.fit(spec, text, area.w, area.h, stack)
		const dom = editor.view.dom as HTMLElement
		dom.style.fontSize = `${size}px`
		// The block of lines sits at the top, the middle or the bottom of the area, as the drawn
		// text does (spec `text-box`, design D3).
		const top = this.layout.paddingTop(spec, text, area, stack, this.align)
		dom.style.padding = `${top}px ${spec.padding}px ${spec.padding}px`
		dom.style.color = this.color ?? spec.color
		dom.style.fontFamily = stack
		dom.style.textAlign = spec.align
		dom.setAttribute('data-font', this.font ?? '')
		dom.setAttribute('data-text-color', this.color ?? spec.color)
		// A plain text is one line, cut at the edge of its field like the drawn one.
		if (spec.plain) dom.style.whiteSpace = 'nowrap'
		dom.setAttribute('data-fontsize', String(size))
		if (spec.placement.type === 'onLine') {
			// A label on a line grows with its text from its centre: no fixed box, nothing cut.
			this.height = box.h
			element.style.height = 'auto'
			dom.style.overflow = 'visible'
			dom.style.height = 'auto'
		} else if (spec.grow) {
			const needed = this.layout.needed(spec, text, area.w, stack)
			// An auto free text is exactly as high as its text; a fitted text and a Post-it grow.
			this.height = exactText(spec) ? needed : Math.max(box.h, needed)
			element.style.height = `${this.height}px`
		} else {
			// A label is cut at the edge of its area: the editor keeps the size of the area.
			this.height = box.h
			element.style.height = `${area.h}px`
			dom.style.overflow = 'hidden'
			dom.style.height = `${area.h}px`
		}
		return this.height
	}
}
