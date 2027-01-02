import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from 'react'

interface Props {
	label: string
	initial: string
	/** Enter and a blur give the text of the field; Escape gives `null`. */
	onDone: (value: string | null) => void
	/** The test id and the class of the field: the page list's by default. */
	testId?: string
	className?: string
}

/**
 * The rename field of a page row (change `pages-ui`, spec `pages`, "Renaming a page in the list",
 * design D5): focused with its whole text selected, so that typing replaces the name. Enter
 * validates, Escape cancels, a blur validates. Every key typed in it is the field's: none reaches
 * the list or the board (Backspace and Delete would otherwise delete the selection of the board).
 */
export const RenameField = forwardRef<HTMLInputElement, Props>(function RenameField(
	{ label, initial, onDone, testId = 'page-name-field', className = 'page-name-field' },
	ref,
) {
	const input = useRef<HTMLInputElement>(null)
	const done = useRef(false)
	useImperativeHandle(ref, () => input.current as HTMLInputElement)

	useLayoutEffect(() => {
		input.current?.focus()
		input.current?.select()
	}, [])

	const finish = (value: string | null) => {
		if (done.current) return
		done.current = true
		onDone(value)
	}

	return (
		<input
			ref={input}
			type="text"
			className={className}
			data-testid={testId}
			aria-label={label}
			defaultValue={initial}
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
			onBlur={(e) => finish(e.currentTarget.value)}
		/>
	)
})
