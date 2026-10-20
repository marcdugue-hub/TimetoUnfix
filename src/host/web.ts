import type { HostAdapter, HostFile } from './index'

/** The `HostAdapter` of a plain web page: a file chooser, a download, `navigator.language`. */
export function webHost(): HostAdapter {
	return {
		openFile,
		saveFile,
		locale: () => navigator.language,
		openExternal: (url) => {
			// `noopener` and `noreferrer`: the page that opens is not given to the one that opens.
			window.open(url, '_blank', 'noopener,noreferrer')
		},
	}
}

function openFile(): Promise<HostFile | null> {
	return new Promise((resolve) => {
		const input = document.createElement('input')
		input.type = 'file'
		input.accept = '.ttufx'
		input.hidden = true
		// Attached while the chooser is open: a detached input may be collected before it answers.
		document.body.append(input)
		const done = (file: HostFile | null) => {
			input.remove()
			resolve(file)
		}
		input.addEventListener('change', async () => {
			const file = input.files?.[0]
			done(file ? { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) } : null)
		})
		input.addEventListener('cancel', () => done(null))
		input.click()
	})
}

/** The web cannot write in place: every save downloads a file. */
async function saveFile(file: HostFile): Promise<void> {
	const url = URL.createObjectURL(new Blob([file.bytes as BlobPart], { type: 'application/zip' }))
	const link = document.createElement('a')
	link.href = url
	link.download = file.name
	document.body.append(link)
	link.click()
	link.remove()
	setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
