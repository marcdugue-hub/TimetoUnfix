import {
	type CSSProperties,
	type ReactNode,
	type RefObject,
	useEffect,
	useLayoutEffect,
	useRef,
} from 'react'
import { placeSubPalette } from './palette/place'

/** The gap between the palette and the toolbar, in screen pixels (spec `shape-toolbar`). */
const GAP = 8
/** The margin the palette keeps inside the board, in screen pixels. */
const MARGIN = 8
/** The border of the toolbar, in screen pixels: the palette is placed from its padding box. */
const BORDER = 1
/** The padding of the palette, around its entries: a target for a press on the panel itself. */
const PADDING = 6
const ARROWS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])

const PANEL: CSSProperties = {
	position: 'absolute',
	zIndex: 10,
	boxSizing: 'border-box',
	margin: 0,
	minWidth: 0,
	padding: PADDING,
	background: '#fff',
	border: '1px solid #d0d0d0',
	borderRadius: 6,
	boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
	overflowY: 'auto',
	overflowX: 'hidden',
}

interface Props {
	/** True while the palette is open: the button that opened it stays in place. */
	open: boolean
	/** The accessible name of the palette, in the language of the interface. */
	label: string
	/** The `data-testid` of the palette, one per palette. */
	testId: string
	/** The button that opens and closes the palette: Escape gives it the focus back. */
	trigger: RefObject<HTMLElement | null>
	onClose: () => void
	children: ReactNode
}

/**
 * One secondary palette, shared by every toolbar (spec `shape-toolbar`, design D1 to D3): a panel
 * absolutely positioned in the toolbar that opened it, so that the toolbar never changes size and
 * the panel follows it when the camera moves. It opens right above the toolbar, or below it when
 * there is no room, stays inside the board, scrolls when its side is too short, takes the focus on
 * its current entry, moves the focus with the four arrows, closes on Escape (giving the focus back
 * to the trigger) and on a press outside, and decides no rule of its own: its entries call the
 * command of their caller, which is one history entry in the core.
 */
export function SubPalette({ open, label, testId, trigger, onClose, children }: Props) {
	const ref = useRef<HTMLFieldSetElement>(null)

	// Placed after each open, from the box of the toolbar, of the trigger and of the panel itself.
	// The styles are written directly, so that a measure never sets a state and never loops.
	useLayoutEffect(() => {
		if (!open) return
		const panel = ref.current
		const button = trigger.current
		// The bar is the containing block of the panel: the toolbar it is rendered in, at any depth.
		const bar = panel?.closest('[role="toolbar"]')
		const board = bar?.parentElement
		if (!panel || !button || !bar || !board) return
		const rect = (element: Element) => {
			const r = element.getBoundingClientRect()
			return { x: r.x, y: r.y, w: r.width, h: r.height }
		}
		// The natural size of the panel: the room left on the chosen side only caps it.
		panel.style.maxHeight = 'none'
		const natural = rect(panel)
		const placement = placeSubPalette({
			board: rect(board),
			bar: rect(bar),
			trigger: rect(button),
			palette: { w: natural.w, h: natural.h },
			gap: GAP,
			margin: MARGIN,
			border: BORDER,
		})
		panel.style.top = `${placement.top}px`
		panel.style.left = `${placement.left}px`
		panel.style.maxHeight = `${placement.maxHeight}px`
	}, [open, trigger])

	// The focus starts on the entry that is marked, or on the first one when none is.
	useEffect(() => {
		if (!open) return
		const panel = ref.current
		if (!panel) return
		const entries = [...panel.querySelectorAll<HTMLElement>('button')]
		const current = entries.find((entry) => entry.getAttribute('aria-pressed') === 'true')
		;(current ?? entries[0])?.focus()
	}, [open])

	// Escape closes the palette and nothing else, and gives the focus back to its trigger; a press
	// outside closes it and then acts as it would have with no palette. A press on the trigger
	// reaches its own toggle, and a press on another button of the toolbar closes this palette
	// before that button opens its own; the commands of the page (the language among them) leave it
	// open.
	useEffect(() => {
		if (!open) return
		const panel = ref.current
		const bar = panel?.closest('[role="toolbar"]')
		const outside = (e: PointerEvent) => {
			const target = e.target
			if (!(target instanceof Element)) return
			if (panel?.contains(target)) return
			if (bar?.contains(target)) {
				if (!trigger.current?.contains(target)) onClose()
				return
			}
			if (target.closest('[data-text-ui]')) return
			onClose()
		}
		const onKey = (e: KeyboardEvent) => {
			if (e.key !== 'Escape') return
			e.preventDefault()
			e.stopPropagation()
			onClose()
			trigger.current?.focus()
		}
		document.addEventListener('pointerdown', outside, true)
		window.addEventListener('keydown', onKey, true)
		return () => {
			document.removeEventListener('pointerdown', outside, true)
			window.removeEventListener('keydown', onKey, true)
		}
	}, [open, trigger, onClose])

	if (!open) return null

	// The four arrows move the focus between the entries, in a cycle; Tab follows the DOM order.
	const arrows = (e: { key: string; preventDefault(): void; stopPropagation(): void }) => {
		if (!ARROWS.has(e.key)) return
		const panel = ref.current
		if (!panel) return
		const entries = [...panel.querySelectorAll<HTMLElement>('button:not([disabled])')]
		const at = entries.indexOf(document.activeElement as HTMLElement)
		if (at < 0) return
		e.preventDefault()
		e.stopPropagation()
		const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1
		entries[(at + step + entries.length) % entries.length]?.focus()
	}

	return (
		<fieldset ref={ref} aria-label={label} data-testid={testId} style={PANEL} onKeyDown={arrows}>
			{children}
		</fieldset>
	)
}
