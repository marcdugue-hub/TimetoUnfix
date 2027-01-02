/**
 * The screens that `npm run screenshots` captures (change `provider-assets-and-screenshots`,
 * design D5, decision 0141): data only, read by `tooling/scripts/screenshots.ts` and captured by
 * `online.screen.ts`, so that the list cannot differ from what is captured.
 */
export interface Screen {
	/** The name of the picture and of the capture test (`<name> [default]`). */
	name: string
	/** An online screen is also captured with the example theme of `deploy/theme/`. */
	online: boolean
	/** What the picture shows. */
	title: string
}

export const SCREENS: readonly Screen[] = [
	{ name: 'sign-in', online: true, title: 'The sign-in screen with both provider buttons' },
	{ name: 'owner-screen', online: true, title: 'A signed-in owner on the board of another owner' },
	{ name: 'documents', online: true, title: 'The documents page of a signed-in owner' },
	{ name: 'share-dialog', online: true, title: 'The Share dialog open on a board' },
	{ name: 'account-menu', online: true, title: 'The account menu open on a board' },
	{ name: 'privacy', online: true, title: 'The privacy page' },
	{
		name: 'navigation-trackpad',
		online: true,
		title: 'A board in Trackpad mode, the pointer on the Mouse button and its switch tooltip',
	},
	{
		name: 'navigation-mouse',
		online: true,
		title: 'A board in Mouse mode, the pointer on the Trackpad button and its switch tooltip',
	},
	{ name: 'navigation-mouse-fr', online: true, title: 'The board of navigation-mouse in French' },
	{
		name: 'navigation-hand',
		online: true,
		title: 'Space held over the board, the open hand cursor drawn by the capture',
	},
	{
		name: 'hand-tool-off',
		online: true,
		title: 'A board with the Hand off, the pointer on the Hand toggle and its tooltip',
	},
	{
		name: 'laser-tooltip',
		online: true,
		title: 'The pointer on the laser toggle, its tooltip wholly inside the window',
	},
	{ name: 'laser-tooltip-fr', online: true, title: 'The screen of laser-tooltip in French' },
	{
		name: 'hand-tool-on',
		online: true,
		title:
			'The Hand tool on, the pointer over the board, the open hand cursor drawn by the capture',
	},
	{
		name: 'hand-tool-drag',
		online: true,
		title: 'A Hand tool drag held over the board, the closed hand cursor drawn by the capture',
	},
	{
		name: 'zoom-menu-fit',
		online: true,
		title:
			'The zoom menu open above the number on a board with a few shapes: four levels, a separator and Fit to content',
	},
	{ name: 'zoom-menu-fit-fr', online: true, title: 'The screen of zoom-menu-fit in French' },
	{
		name: 'context-menu-selection',
		online: true,
		title:
			'The context menu open over a selected Post-it on a board with a few shapes: three sections set apart by separators',
	},
	{
		name: 'context-menu-selection-fr',
		online: true,
		title: 'The screen of context-menu-selection in French',
	},
	{
		name: 'context-menu-board',
		online: true,
		title: 'The board menu open on an empty place of a board with a few shapes',
	},
	{
		name: 'context-menu-board-fr',
		online: true,
		title: 'The screen of context-menu-board in French',
	},
	{ name: 'flowchart-symbols', online: false, title: 'The Start and Subprocess tools and shapes' },
	{
		name: 'connector-path',
		online: false,
		title:
			'An edited curve selected: its knot, its control handles, the Reset path button and the reminder of the path shortcuts',
	},
	{
		name: 'connector-orthogonal',
		online: false,
		title:
			'An edited right-angle connector selected: its point handles (an inserted point included), its segment handles, the Reset path button and the reminder of the path shortcuts',
	},
	{
		name: 'page-tools-dialog',
		online: true,
		title:
			'A signed-in owner on its board, the Tools dialog of the current page open over the page list, the Diagram switch of the Owner column and the Common switch of the Participants column off, the palette without the Shapes group',
	},
	{
		name: 'page-tools-dialog-fr',
		online: true,
		title: 'The screen of page-tools-dialog in French',
	},
	{
		name: 'page-tools-guest',
		online: true,
		title:
			'A guest whose page hides the unFIX family in its Participants column, its page list open with no "..." button and no row "Create a new page"',
	},
	{ name: 'page-tools-guest-fr', online: true, title: 'The screen of page-tools-guest in French' },
	{
		name: 'documents-more-menu',
		online: true,
		title:
			'The More menu of a board of My boards open: Rename, Duplicate, Share, Versions, Download, Move to, a separator and Delete in red',
	},
	{
		name: 'documents-more-menu-shared',
		online: true,
		title: 'The More menu of a board of Shared with me open, the same items as under My boards',
	},
	{
		name: 'documents-more-menu-fr',
		online: true,
		title: 'The screen of documents-more-menu in French',
	},
	{
		name: 'documents-more-menu-shared-fr',
		online: true,
		title: 'The screen of documents-more-menu-shared in French',
	},
	{
		name: 'documents-templates',
		online: true,
		title:
			'The documents page of an owner with two boards and three personal templates: New board and Import a board in My boards, the card Templates with New template',
	},
	{
		name: 'documents-templates-fr',
		online: true,
		title: 'The screen of documents-templates in French',
	},
	{
		name: 'documents-folders',
		online: true,
		title:
			'The documents page grouped by folder: My boards with the default folder "Ada", a folder "Clients" holding two boards and an empty folder "Archive"; Shared with me with two groups, each followed by its creator',
	},
	{
		name: 'documents-folders-fr',
		online: true,
		title: 'The screen of documents-folders in French',
	},
	{
		name: 'documents-thumbnails',
		online: true,
		title:
			'My boards with the preview of each board before its title: "Quarterly plan" shows a picture of its first page, "Workshop notes", never opened, the neutral placeholder',
	},
	{
		name: 'documents-move-to',
		online: true,
		title:
			'The dialog Move to of a board of My boards: the folders of its creator as radio buttons, its folder checked, Cancel and Move',
	},
	{
		name: 'documents-move-to-fr',
		online: true,
		title: 'The screen of documents-move-to in French',
	},
	{
		name: 'documents-delete-folder',
		online: true,
		title:
			'The confirmation of the deletion of the folder "Clients": its boards go to the default folder, Cancel and Delete in red',
	},
	{
		name: 'documents-delete-folder-fr',
		online: true,
		title: 'The screen of documents-delete-folder in French',
	},
	{
		name: 'template-editor',
		online: true,
		title:
			'The template editor of a template "Crews" holding a Base and two Post-its: its title, "Template" and "Saved" in the top bar, no page control, Share or Presentation',
	},
	{ name: 'template-editor-fr', online: true, title: 'The screen of template-editor in French' },
	{
		name: 'template-export-menu',
		online: true,
		title:
			'A signed-in owner on its board, the page list open and the menu of the page "Crews" holding Export as template after Tools…',
	},
	{
		name: 'template-export-menu-fr',
		online: true,
		title: 'The screen of template-export-menu in French',
	},
	{
		name: 'templates-menu',
		online: true,
		title:
			'A signed-in owner on its board, the Templates menu of the File group open: Server templates with "Team start", My templates with "Crews"',
	},
	{
		name: 'new-board-from-template',
		online: true,
		title:
			'The documents page with the dialog New board from template open: Server templates with "Team start" and Copy to my templates, My templates with "Crews", Close',
	},
	{
		name: 'templates-menu-fr',
		online: true,
		title: 'The screen of templates-menu in French',
	},
	{
		name: 'new-board-from-template-fr',
		online: true,
		title: 'The screen of new-board-from-template in French',
	},
	{
		name: 'reader-board',
		online: true,
		title:
			'A reader who joined with the reader link, on a board holding a few shapes, a legend and a card: its page list closed, the zoom cluster with the Hand tool button, and no palette drawn',
	},
	{ name: 'reader-board-fr', online: true, title: 'The screen of reader-board in French' },
	{
		name: 'palette-drag',
		online: false,
		title:
			'The Crew tile dragged over a Base holding a Crew bar: the ghost of the new bar at half opacity and the guide of its left edge',
	},
	{
		name: 'palette-drop',
		online: false,
		title:
			'The same board after the drop: the new Crew bar selected in the Base, no ghost, no guide',
	},
]
