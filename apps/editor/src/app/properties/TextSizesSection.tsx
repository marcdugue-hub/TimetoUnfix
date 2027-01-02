import type { TextFamily, TextSizes } from '../../core-pkg/board'
import type { Key } from '../../i18n'
import { TEXT_SIZE_MAX, TEXT_SIZE_MIN, type TextSizeGesture } from '../text/size'
import { TextSizeControl } from '../text/TextSizeControl'
import { stepTextSizeRow, TEXT_FAMILIES } from './text-sizes'

interface Props {
	/** The size of each row as the dialog edits it; an absent family is an empty row. */
	sizes: TextSizes
	/** The placeholder of each row: the size its family takes with no size. */
	references: Readonly<Record<TextFamily, number>>
	t: (key: Key) => string
	onChange: (family: TextFamily, size: number | undefined) => void
}

/** The row's own size after a gesture of its control. */
function sizeAfter(
	value: number | undefined,
	gesture: TextSizeGesture,
	placeholder: number,
): number | undefined {
	if (gesture.kind === 'set') return gesture.value
	if (gesture.kind === 'auto') return undefined
	return stepTextSizeRow(value, gesture.delta, placeholder)
}

/**
 * The Text sizes section of the Properties dialog (spec `document-properties`, change
 * `text-size-defaults`, design D9): one row per family with the text size control of the toolbars.
 * It writes nothing: the dialog reads the rows on Apply.
 */
export function TextSizesSection({ sizes, references, t, onChange }: Props) {
	return (
		<section
			className="properties-section"
			data-testid="properties-text-sizes"
			aria-labelledby="properties-text-sizes-heading"
		>
			<h3 id="properties-text-sizes-heading" className="properties-subheading">
				{t('properties.textSizes')}
			</h3>
			{TEXT_FAMILIES.map((family) => {
				const value = sizes[family] ?? undefined
				const placeholder = references[family]
				const current = value ?? placeholder
				const name = t(`properties.size.${family}` as Key)
				return (
					<div
						key={family}
						className="properties-size-row"
						data-testid={`properties-text-size-${family}`}
					>
						<span className="properties-label">{name}</span>
						<TextSizeControl
							shown={{
								value,
								placeholder: value === undefined ? String(placeholder) : '',
								auto: value === undefined,
								canMinus: current > TEXT_SIZE_MIN,
								canPlus: current < TEXT_SIZE_MAX,
							}}
							t={t}
							name={name}
							passEscape
							onChange={(gesture) => onChange(family, sizeAfter(value, gesture, placeholder))}
						/>
					</div>
				)
			})}
		</section>
	)
}
