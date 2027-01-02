import {
	type CSSProperties,
	type FocusEvent,
	type PointerEvent,
	type ReactNode,
	useEffect,
	useId,
	useRef,
	useState,
} from 'react'

/** How long the pointer rests on a control before its tooltip shows, in milliseconds. */
const REST_MS = 400

/**
 * Where the tooltip sits against its control. `above-end` lines its right edge up with the
 * control's: for a control at the right edge of the window, where a centred tooltip would be cut.
 */
export type Placement = 'below' | 'above' | 'above-end' | 'right'

/**
 * The props to spread on a control so that it shows a tooltip: after the pointer rests on it, and
 * at once when it gets the focus from the keyboard (`title` alone does not show on focus). The
 * tooltip names the control; the control keeps its own accessible name. It is placed in screen
 * coordinates from the box of the control, so that a panel that scrolls does not cut it.
 */
export function useTooltip(text: string, placement: Placement = 'below') {
	const [at, setAt] = useState<DOMRect | null>(null)
	const timer = useRef<number | undefined>(undefined)
	const id = useId()

	const cancel = () => window.clearTimeout(timer.current)
	useEffect(() => () => window.clearTimeout(timer.current), [])
	const hide = () => {
		cancel()
		setAt(null)
	}

	const handlers = {
		'aria-describedby': at ? id : undefined,
		onPointerEnter: (e: PointerEvent<HTMLElement>) => {
			cancel()
			const target = e.currentTarget
			timer.current = window.setTimeout(() => setAt(target.getBoundingClientRect()), REST_MS)
		},
		onPointerLeave: hide,
		onPointerDown: hide,
		onFocus: (e: FocusEvent<HTMLElement>) => {
			// A press gives the focus too: only the keyboard focus shows the tooltip.
			if (e.currentTarget.matches(':focus-visible')) setAt(e.currentTarget.getBoundingClientRect())
		},
		onBlur: hide,
	}
	const style: CSSProperties | null = at
		? placement === 'right'
			? { left: at.right + 8, top: at.top + at.height / 2, transform: 'translateY(-50%)' }
			: placement === 'above'
				? { left: at.left + at.width / 2, top: at.top - 6, transform: 'translate(-50%, -100%)' }
				: placement === 'above-end'
					? { left: at.right, top: at.top - 6, transform: 'translate(-100%, -100%)' }
					: { left: at.left + at.width / 2, top: at.bottom + 6, transform: 'translateX(-50%)' }
		: null
	const tooltip: ReactNode = style ? (
		<span role="tooltip" id={id} className="tooltip" style={{ ...style, position: 'fixed' }}>
			{text}
		</span>
	) : null
	return { handlers, tooltip }
}
