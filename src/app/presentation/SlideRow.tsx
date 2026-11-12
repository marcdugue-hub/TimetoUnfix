import { memo } from 'react'
import type { SlideInfo } from '../../core-pkg/board'

interface Props {
	slide: SlideInfo
	/** The number of the slide, 1 for the first. */
	number: number
}

/**
 * One row of the list of the slides (change `presentation-sequence`, design D8): the number of the
 * slide, the name of its frame and the name of its page. Memoized, so that a delta that does not
 * change the slide does not draw the row again.
 */
export const SlideRow = memo(function SlideRow({ slide, number }: Props) {
	return (
		<li className="slide-row" data-testid="slide-row" data-slide={slide.id}>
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
