/**
 * A fill drawn as a small square (change `sub-palettes`, design D4): a rectangle of the colour, or
 * a white square crossed by a diagonal bar for "No fill", the usual "none" mark, so that the choice
 * reads as explicit. One SVG serves the fill button of the Base toolbar and the swatches of its
 * palette, and a test reads the mark itself (`data-part="fill-none-bar"`), not a CSS effect.
 */
export function FillSwatch({ color, size = 16 }: { color?: string; size?: number }) {
	return (
		<svg
			width={size}
			height={size}
			viewBox="0 0 16 16"
			aria-hidden="true"
			focusable="false"
			style={{ display: 'block' }}
		>
			<rect
				x="0.5"
				y="0.5"
				width="15"
				height="15"
				rx="2"
				fill={color ?? '#ffffff'}
				stroke="#b0b0b0"
			/>
			{color === undefined && (
				<line
					data-part="fill-none-bar"
					x1="1.5"
					y1="1.5"
					x2="14.5"
					y2="14.5"
					stroke="#b0b0b0"
					strokeWidth="1.5"
				/>
			)}
		</svg>
	)
}
