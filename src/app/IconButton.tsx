import { type ButtonHTMLAttributes, type ReactNode, type Ref, useLayoutEffect, useRef } from 'react'
import { iconNode } from './icons'
import { useTooltip } from './Tooltip'

/** A pictogram of the interface, drawn at `size` pixels in the color of the text around it. */
export function UiIcon({ name, size = 20 }: { name: string; size?: number }) {
	const ref = useRef<HTMLSpanElement>(null)
	useLayoutEffect(() => {
		const node = iconNode(name)
		if (!node || !ref.current) return
		node.setAttribute('width', String(size))
		node.setAttribute('height', String(size))
		node.setAttribute('data-icon', name)
		ref.current.replaceChildren(node)
	}, [name, size])
	return <span ref={ref} aria-hidden="true" style={{ display: 'inline-flex' }} />
}

interface Props
	extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label' | 'children' | 'className'> {
	/** The name of the command: its accessible name and its tooltip. No visible text. */
	label: string
	/** What the tooltip says when it is not the name (a disabled command says why). */
	hint?: string
	testId: string
	/** Set on a button that keeps a state: a tool that is armed. */
	pressed?: boolean
	/** Set on a switch: the button then has the role `switch`. */
	checked?: boolean
	placement?: 'below' | 'above' | 'right'
	className?: string
	ref?: Ref<HTMLButtonElement>
	children: ReactNode
}

/**
 * An icon button: a pictogram, an accessible name and a tooltip, reachable with the keyboard. It
 * shows no word; the state of a switch is told by the pictogram and by `aria-checked`.
 */
export function IconButton({
	label,
	hint,
	testId,
	pressed,
	checked,
	placement = 'below',
	className = '',
	children,
	onPointerDown,
	...rest
}: Props) {
	const { handlers, tooltip } = useTooltip(hint ?? label, placement)
	const state =
		checked !== undefined
			? { role: 'switch', 'aria-checked': checked }
			: pressed !== undefined
				? { 'aria-pressed': pressed }
				: {}
	return (
		<>
			<button
				type="button"
				className={`icon-button ${className}`.trim()}
				aria-label={label}
				data-testid={testId}
				// Safari leaves buttons out of the Tab order unless a setting is on; an explicit
				// tabindex puts them back, so that the toolbar works with the keyboard everywhere.
				tabIndex={0}
				{...state}
				{...handlers}
				{...rest}
				// A press hides the tooltip, and still reaches a handler of the caller (a palette tile
				// that starts a drag, change `palette-drag-drop`).
				onPointerDown={(e) => {
					handlers.onPointerDown()
					onPointerDown?.(e)
				}}
			>
				{children}
			</button>
			{tooltip}
		</>
	)
}
