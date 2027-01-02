// Advisory selection. The complete CI suites remain independent of this command.
import { execFileSync } from 'node:child_process'

const args = process.argv.slice(2)
const planOnly = args[0] === '--plan'
if (planOnly) args.shift()
function git(...args: string[]) {
	return execFileSync('git', args, { encoding: 'utf8' }).split('\0').filter(Boolean)
}
const paths = args.length
	? args
	: [
			...git('diff', '--name-only', '-z', 'origin/main...HEAD'),
			...git('diff', '--name-only', '-z', 'HEAD'),
			...git('ls-files', '--others', '--exclude-standard', '-z'),
		]
const suites = new Set<string>()
for (const path of paths) {
	if (/^(apps\/editor\/src\/app\/collab|crates\/board-server)\//.test(path)) {
		for (const name of ['guest-links', 'live-sync', 'online-client'])
			suites.add(`tests/e2e/${name}.spec.ts`)
	} else if (/^crates\/board-(file|io)\//.test(path)) suites.add('tests/e2e/document-file.spec.ts')
	else if (path.startsWith('apps/editor/src/app/text/')) suites.add('tests/e2e/text-style.spec.ts')
	else if (/^(apps|tests)\/desktop\//.test(path)) suites.add('desktop')
	else if (/^tests\/e2e\/[\w-]+\.spec\.ts$/.test(path)) suites.add(path)
	else suites.add('full')
}
const plan = !suites.size || suites.has('full') ? ['full'] : [...suites].sort()
console.log(JSON.stringify(plan))
if (!planOnly) {
	const run = (...args: string[]) => {
		const npm = process.env.npm_execpath
		if (!npm) throw new Error('Use npm run test:focus')
		execFileSync(process.execPath, [npm, 'run', ...args], { stdio: 'inherit' })
	}
	if (plan.includes('full')) {
		run('build')
		run('test:unit')
		run('test:core')
		run('test:e2e')
		run('test:desktop')
	} else {
		const browser = plan.filter((s) => s !== 'desktop')
		if (browser.length) run('test:e2e', '--', '--project=chromium', ...browser)
		if (plan.includes('desktop')) {
			run('build')
			run('test:desktop')
		}
	}
}
