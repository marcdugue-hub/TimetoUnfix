import type { PageInfo } from '../../core-pkg/board'
import type { Key } from '../../i18n'
import { UiIcon } from '../IconButton'
import { useTooltip } from '../Tooltip'

interface Props {
	t: (key: Key) => string
	pages: readonly PageInfo[]
	currentPage: string
}

/**
 * The page control at the top left of the board (change `pages-ui`, spec `pages`, design D1, D2):
 * a compact button that shows the name of the current page and a chevron, with the full name in
 * its tooltip. It takes types only from the core package; `BoardPage` gives it the pages that the
 * gateway publishes and the callbacks that reach the gateway.
 */
export function PageControl({ t, pages, currentPage }: Props) {
	const name = pages.find((p) => p.id === currentPage)?.name ?? ''
	const { handlers, tooltip } = useTooltip(name)
	return (
		<div className="page-control-root">
			<button
				type="button"
				className="page-control"
				data-testid="page-control"
				data-page-control=""
				aria-label={t('pages.control').replace('{name}', name)}
				aria-haspopup="menu"
				aria-expanded={false}
				{...handlers}
			>
				<span className="page-control-name">{name}</span>
				<UiIcon name="ui-chevron-down" size={16} />
			</button>
			{tooltip}
		</div>
	)
}
