import { memo } from 'react'
import type { SlideInfo } from '../../core-pkg/board'
import type { Key } from '../../i18n'
import { IconButton, UiIcon } from '../IconButton'

/** The parts of a row that keep the focus across a reorder (design D8). */
export type SlidePart = 'row' | 'up' | 'down'

interface Props {
	slide: SlideInfo
	/** The number of the slide, 1 for the first. */
	number: number
	/** The number of slides: the last one cannot move down. */
	count: number
	t: (key: Key) => string
	/** Goes to the slide (design D7). */
	onGo: (slide: SlideInfo) => void
	/** Moves the slide to `index` of the sequence; `part` is the control that asked. */
	onMove: (slide: SlideInfo, index: number, part: SlidePart) => void
}

/**
 * One row of the list of the slides (change `presentation-sequence`, design D8): the number of the
 * slide, the name of its frame and the name of its page, and its Move up and Move down buttons.
 * Memoized, so that a delta that does not change the slide does not draw the row again.
 */
export const SlideRow = memo(function SlideRow({ slide, number, count, t, onGo, onMove }: Props) {
	const index = number - 1
	const first = index === 0
	const last = index === count - 1
	const named = (key: Key) => t(key).replace('{name}', slide.name)
	return (
		// The row is the control that goes to the slide: a click, Enter or Space (design D8).
		<li
			className="slide-row"
			data-testid="slide-row"
			data-slide={slide.id}
			// biome-ignore lint/a11y/noNoninteractiveTabindex: the row is focusable, it goes to its slide
			tabIndex={0}
			onClick={(event) => {
				if ((event.target as Element).closest('button')) return
				onGo(slide)
			}}
			onKeyDown={(event) => {
				if (event.target !== event.currentTarget) return
				if (event.key !== 'Enter' && event.key !== ' ') return
				// The key is the row's: the board does not open the selection with it.
				event.preventDefault()
				event.stopPropagation()
				onGo(slide)
			}}
		>
			<span className="slide-number" data-part="slide-number">
				{number}
			</span>
			<span className="slide-text">
				<span className="slide-name" data-part="slide-name">
					{slide.name}
				</span>
				<span className="slide-page" data-part="slide-page">
					{slide.pageName}
				</span>
			</span>
			<span className="slide-actions">
				{/* At the ends the button stays in the keyboard path and says why it does nothing. */}
				<IconButton
					className="slide-button"
					label={named('presentation.moveUpNamed')}
					hint={t(first ? 'presentation.firstSlide' : 'presentation.moveUp')}
					testId="slide-up"
					aria-disabled={first ? true : undefined}
					onClick={first ? undefined : () => onMove(slide, index - 1, 'up')}
				>
					<UiIcon name="ui-arrow-up" size={16} />
				</IconButton>
				<IconButton
					className="slide-button"
					label={named('presentation.moveDownNamed')}
					hint={t(last ? 'presentation.lastSlide' : 'presentation.moveDown')}
					testId="slide-down"
					aria-disabled={last ? true : undefined}
					onClick={last ? undefined : () => onMove(slide, index + 1, 'down')}
				>
					<UiIcon name="ui-arrow-down" size={16} />
				</IconButton>
			</span>
		</li>
	)
})
