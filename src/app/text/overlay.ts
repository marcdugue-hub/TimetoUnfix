import { Editor } from '@tiptap/core'
import { Selection } from '@tiptap/pm/state'
import type { Camera } from '../../core-pkg/board'
import { fromDoc, toDoc } from './convert'
import { textExtensions } from './extensions'
import type { TextSpec } from './fit'
import type { TextCodec, TextLayout } from './layout'

/** The box of the shape being edited, in document units. */
export interface EditBox {
	id: string
	x: number
	y: number
	w: number
	h: number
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

	constructor(
		private readonly parent: HTMLElement,
		private readonly layout: TextLayout,
		private readonly codec: TextCodec,
		/** The wheel keeps moving the camera over an open shape. */
		private readonly onWheel: (e: WheelEvent) => void,
		/** A press with the accelerator key on a link of the open text. */
		private readonly onPress: (e: PointerEvent) => void,
	) {}

	get id(): string | null {
		return this.box?.id ?? null
	}

	/** The height the open shape is drawn with: the document's, or more if the text needs it. */
	get drawnHeight(): number {
		return Math.max(this.box?.h ?? 0, this.height)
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
	): void {
		this.close()
		this.box = box
		this.spec = spec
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
			extensions: textExtensions(),
			content: toDoc(this.codec.read(text)),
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

	/** Puts the editor over the shape again, after a move of the camera or a change of the shape. */
	place(box: EditBox, camera: Camera): void {
		const element = this.element
		if (!element) return
		this.box = box
		element.style.left = `${(box.x - camera.x) * camera.zoom}px`
		element.style.top = `${(box.y - camera.y) * camera.zoom}px`
		element.style.width = `${box.w}px`
		element.style.height = `${Math.max(box.h, this.height)}px`
		element.style.transform = `scale(${camera.zoom})`
	}

	/** The text as the editor holds it now, as the core writes it, and the height it needs. */
	commit(): Committed {
		const { editor, box, spec } = this
		if (!editor || !box || !spec) return { text: '', minHeight: 0 }
		const text = this.codec.write(fromDoc(editor.getJSON()))
		return { text, minHeight: this.layout.needed(spec, text, box.w) }
	}

	close(): void {
		this.editor?.destroy()
		this.element?.remove()
		this.editor = null
		this.element = null
		this.box = null
		this.spec = null
		this.height = 0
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
		const size = this.layout.fit(spec, text, box.w, box.h)
		const dom = editor.view.dom as HTMLElement
		dom.style.fontSize = `${size}px`
		dom.style.padding = `${spec.padding}px`
		dom.setAttribute('data-fontsize', String(size))
		this.height = Math.max(box.h, this.layout.needed(spec, text, box.w))
		element.style.height = `${this.height}px`
		return this.height
	}
}
