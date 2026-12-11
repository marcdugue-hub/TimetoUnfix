import { resolve } from 'node:path'
import { test } from '@playwright/test'
import { type Fake, type SignedInServer, startFake, startSignedIn } from '../helpers/auth'
import { ADA } from '../helpers/owners'

/**
 * The online screens of `npm run screenshots` (change `provider-assets-and-screenshots`, design
 * D5): the fake provider and two signed-in servers, the second with the example theme of
 * `deploy/theme/`; one test per screen and look, titled `<name> [default]` or `<name> [themed]`.
 */

/** The second owner, for the board of another owner. */
const GRACE = { email: 'grace@example.test', name: 'Grace' }

let fake: Fake
let plain: SignedInServer
let themed: SignedInServer

test.beforeAll(async () => {
	fake = await startFake()
	const owners = [ADA.email, GRACE.email]
	plain = await startSignedIn(fake, owners)
	themed = await startSignedIn(fake, owners, [
		`theme_dir = ${JSON.stringify(resolve('deploy/theme'))}`,
	])
})

test.afterAll(async () => {
	await themed?.stop()
	await plain?.stop()
	await fake?.stop()
})
