import { useLayoutEffect, useRef } from 'react'

/** Where the field of the name of a frame is shown: the drawn name, in client pixels. */
export interface FrameNameSession {
	id: string
	name: string
	/** The left end of the name and the top of the field, in client pixels. */
	left: number
	top: number
}

interface Props {
	session: FrameNameSession
	label: string
	/** Enter and a blur give the text of the field; Escape gives `null`. */
	onDone: (value: string | null) => void
	/**
	 * Gives the board the way to read the text of the field, so that a press on the board, which
	 * ends the edit before the field loses the focus, applies it as a blur would.
	 */
	register: (read: (() => string) | null) => void
}

/**
 * The single-line field of the name of a frame (spec `frames`, "Double clicking the name renames
 * the frame", design D7), built like the rename field of a page: over the drawn name, focused with
 * its whole text selected; Enter and a blur apply, Escape cancels. Every key typed in it is the
 * field's: none reaches the board.
 */
export function FrameNameField({ session, label, onDone, register }: Props) {
	const input = useRef<HTMLInputElement>(null)
	const done = useRef(false)

	useLayoutEffect(() => {
		input.current?.focus()
		input.current?.select()
		register(() => {
			done.current = true
			return input.current?.value ?? session.name
		})
		return () => register(null)
	}, [register, session.name])

	const finish = (value: string | null) => {
		if (done.current) return
		done.current = true
		onDone(value)
	}

	return (
		<input
			ref={input}
			type="text"
			className="frame-name-field"
			data-testid="frame-name-field"
			aria-label={label}
			defaultValue={session.name}
			style={{ left: session.left, top: session.top }}
			onKeyDown={(e) => {
				e.stopPropagation()
				if (e.key === 'Enter') {
					e.preventDefault()
					finish(e.currentTarget.value)
				} else if (e.key === 'Escape') {
					e.preventDefault()
					finish(null)
				}
			}}
			onKeyUp={(e) => e.stopPropagation()}
			onPointerDown={(e) => e.stopPropagation()}
			onBlur={(e) => finish(e.currentTarget.value)}
		/>
	)
}
