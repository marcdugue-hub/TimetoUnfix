import { memo } from 'react'
import type { SlideInfo } from '../../core-pkg/board'

interface Props {
	slide: SlideInfo
	/** The number of the slide, 1 for the first. */
	number: number
	/** Goes to the slide (design D7). */
	onGo: (slide: SlideInfo) => void
}

/**
 * One row of the list of the slides (change `presentation-sequence`, design D8): the number of the
 * slide, the name of its frame and the name of its page. Memoized, so that a delta that does not
 * change the slide does not draw the row again.
 */
export const SlideRow = memo(function SlideRow({ slide, number, onGo }: Props) {
	return (
		// The row is the control that goes to the slide: a click, Enter or Space (design D8).
		<li
			className="slide-row"
			data-testid="slide-row"
			data-slide={slide.id}
			// biome-ignore lint/a11y/noNoninteractiveTabindex: the row is focusable, it goes to its slide
			tabIndex={0}
			onClick={() => onGo(slide)}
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
		</li>
	)
})
