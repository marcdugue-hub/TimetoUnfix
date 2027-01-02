import googleFile from '../../../../../assets/brands/google-g.svg?no-inline'
import microsoftFile from '../../../../../assets/brands/microsoft.svg?no-inline'

/**
 * The mark of a sign-in provider (change `provider-assets-and-screenshots`, decision 0140, design
 * D1): the provider's official file of `assets/brands/`, drawn as an image of its exact bytes
 * (`?no-inline` keeps Vite from rewriting it into a `data:` URI), decorative so that the link stays
 * named by its label. Google's file is the whole 40×40 icon button: the page shows its central
 * 20×20 window, which holds the "G". Nothing for another provider.
 */
export function ProviderMark({ provider }: { provider: string }) {
	if (provider === 'google')
		return (
			<span
				className="sign-in-provider-mark sign-in-provider-mark-google"
				data-testid="provider-mark-google"
				aria-hidden="true"
			>
				<img src={googleFile} alt="" width={40} height={40} draggable={false} />
			</span>
		)
	if (provider === 'microsoft')
		return (
			<span
				className="sign-in-provider-mark sign-in-provider-mark-microsoft"
				data-testid="provider-mark-microsoft"
				aria-hidden="true"
			>
				<img src={microsoftFile} alt="" width={21} height={21} draggable={false} />
			</span>
		)
	return null
}
