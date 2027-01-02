import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { ElectronApplication } from '@playwright/test'

/** What the shell asked a native message box for, as the test can read it (change `window-lifecycle`). */
export interface MessageCall {
	/** The message box was attached to a window (the one that asked), not floating. */
	attached: boolean
	type?: string
	message?: string
	detail?: string
	buttons?: string[]
	defaultId?: number
	cancelId?: number
	noLink?: boolean
}

/** What the shell asked a native dialog for, as the test can read it. */
export interface DialogCall {
	/** The dialog was attached to a window (the one that asked), not floating. */
	attached: boolean
	title?: string
	/** The label of the confirm button, when the shell gives one. */
	buttonLabel?: string
	defaultPath?: string
	filters?: { name: string; extensions: string[] }[]
	properties?: string[]
}

export interface Dialogs {
	/** A temporary folder for the files of this test, removed with `dispose`. */
	dir: string
	/**
	 * The next Open dialog answers these paths (`null` cancels), one answer per call. An answer that
	 * is a list chooses several files, as the Import image dialog allows.
	 */
	answerOpen(...paths: (string | string[] | null)[]): Promise<void>
	/** The next Save dialog answers these paths (`null` cancels), one answer per call. */
	answerSave(...paths: (string | null)[]): Promise<void>
	/**
	 * Answers the message boxes, one button index per call. A message box with no answer yet waits
	 * for one, so that a test can observe the window while the question is up.
	 */
	answerMessageBox(...answers: number[]): Promise<void>
	/** Every Open dialog the shell showed, in order. */
	openCalls(): Promise<DialogCall[]>
	/** Every Save dialog the shell showed, in order. */
	saveCalls(): Promise<DialogCall[]>
	/** Every message box the shell showed, in order. */
	messageCalls(): Promise<MessageCall[]>
	/** How many of each were shown. */
	counts(): Promise<{ open: number; save: number }>
	dispose(): Promise<void>
}

interface State {
	open: DialogCall[]
	save: DialogCall[]
	message: MessageCall[]
	openAnswers: (string | string[] | null)[]
	saveAnswers: (string | null)[]
	messageAnswers: number[]
	/** The message boxes still waiting for an answer, in the order they were shown. */
	messageWaiting: ((answer: number) => void)[]
	/** The file every call is written to, so that a later query reads the same calls. */
	record: string
}

declare global {
	// The state lives in the main process of the app under test.
	var __ttufxDialogs: State | undefined
}

/**
 * Replaces the three native dialogs of the app under test by answers the test queues, through
 * `electronApp.evaluate` (assigning `showOpenDialog`, `showSaveDialog` and `showMessageBox` on the
 * `dialog` module, as decision 0017 measured). A dialog with no answer queued is canceled, and is
 * still counted; a message box waits for its answer. Every call is also written to a file, which
 * the test can still read once the application has quit (a test of the Quit command).
 *
 * `launch` installs the stub for every test, so that closing the app always finds an answer; a
 * later call keeps the installed stub and its answers, and only gives another reader.
 */
export async function stubDialogs(app: ElectronApplication): Promise<Dialogs> {
	const root = await mkdtemp(join(tmpdir(), 'ttufx-desktop-'))
	const dir = join(root, 'files')
	await mkdir(dir)
	const record = await app.evaluate(
		({ dialog }, target) => {
			// The main process keeps its own `require` here; Playwright's evaluate context has none.
			const main = process as unknown as {
				mainModule: { require(id: string): typeof import('node:fs') }
			}
			const { writeFileSync } = main.mainModule.require('node:fs')
			const installed = globalThis.__ttufxDialogs
			if (installed) return installed.record
			const state: State = {
				open: [],
				save: [],
				message: [],
				openAnswers: [],
				saveAnswers: [],
				messageAnswers: [],
				messageWaiting: [],
				record: target,
			}
			globalThis.__ttufxDialogs = state
			const write = () =>
				writeFileSync(
					state.record,
					JSON.stringify({ open: state.open, save: state.save, message: state.message }),
				)
			const describe = (args: unknown[]): DialogCall => {
				const options = (args.length > 1 ? args[1] : args[0]) as Record<string, unknown> | undefined
				return {
					attached: args.length > 1 && args[0] != null,
					title: options?.title as string | undefined,
					buttonLabel: options?.buttonLabel as string | undefined,
					defaultPath: options?.defaultPath as string | undefined,
					filters: options?.filters as DialogCall['filters'],
					properties: options?.properties as string[] | undefined,
				}
			}
			const d = dialog as unknown as Record<string, unknown>
			d.showOpenDialog = async (...args: unknown[]) => {
				state.open.push(describe(args))
				write()
				const answer = state.openAnswers.shift() ?? null
				const chosen = answer === null ? [] : Array.isArray(answer) ? answer : [answer]
				return { canceled: answer === null, filePaths: chosen }
			}
			d.showSaveDialog = async (...args: unknown[]) => {
				state.save.push(describe(args))
				write()
				const answer = state.saveAnswers.shift() ?? null
				return { canceled: answer === null, filePath: answer ?? undefined }
			}
			d.showMessageBox = async (...args: unknown[]) => {
				const options = (args.length > 1 ? args[1] : args[0]) as Record<string, unknown> | undefined
				state.message.push({
					attached: args.length > 1 && args[0] != null,
					type: options?.type as string | undefined,
					message: options?.message as string | undefined,
					detail: options?.detail as string | undefined,
					buttons: options?.buttons as string[] | undefined,
					defaultId: options?.defaultId as number | undefined,
					cancelId: options?.cancelId as number | undefined,
					noLink: options?.noLink as boolean | undefined,
				})
				write()
				const queued = state.messageAnswers.shift()
				const response =
					queued ??
					(await new Promise<number>((resolve) => {
						state.messageWaiting.push(resolve)
					}))
				return { response, checkboxChecked: false }
			}
			return target
		},
		join(root, 'dialogs.json'),
	)
	const read = async (): Promise<Pick<State, 'open' | 'save' | 'message'>> => {
		try {
			return JSON.parse(await readFile(record, 'utf8'))
		} catch {
			return { open: [], save: [], message: [] }
		}
	}
	return {
		dir,
		answerOpen: (...paths) =>
			app.evaluate((_electron, p) => {
				globalThis.__ttufxDialogs?.openAnswers.push(...p)
			}, paths),
		answerSave: (...paths) =>
			app.evaluate((_electron, p) => {
				globalThis.__ttufxDialogs?.saveAnswers.push(...p)
			}, paths),
		answerMessageBox: (...answers) =>
			app.evaluate((_electron, a) => {
				const state = globalThis.__ttufxDialogs
				if (!state) return
				state.messageAnswers.push(...a)
				while (state.messageWaiting.length > 0 && state.messageAnswers.length > 0) {
					state.messageWaiting.shift()?.(state.messageAnswers.shift() as number)
				}
			}, answers),
		openCalls: async () => (await read()).open,
		saveCalls: async () => (await read()).save,
		messageCalls: async () => (await read()).message,
		counts: async () => {
			const { open, save } = await read()
			return { open: open.length, save: save.length }
		},
		dispose: () => rm(root, { recursive: true, force: true }),
	}
}
