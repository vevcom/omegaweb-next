import { takeRefused } from './onlyThisMachine'
import { TEMPLATE_DATABASE, databaseUrl, withAdminClient } from './testDatabase'
import { v4 } from 'uuid'
import NodeEnvironment from 'jest-environment-node'
import type { EnvironmentContext, JestEnvironmentConfig } from '@jest/environment'
import type { Circus } from '@jest/types'

/**
 * A custom Jest environment that gives each test file its own copy of the seeded template database
 * (see `globalSetup.ts`), so concurrent files never share data. A file with `@timezone <zone>` in its
 * first comment runs in that zone, as a browser there does, which a test cannot set itself since its
 * `process.env` is a copy. A test that tries to reach another machine fails.
 */
export default class PrismaTestEnvironment extends NodeEnvironment {
    database: string
    timezone: string | undefined
    hostTimezone: string | undefined

    constructor(config: JestEnvironmentConfig, context: EnvironmentContext) {
        super(config, context)

        this.database = `test-${v4()}`
        Reflect.set(this.global, 'takeRefused', takeRefused)
        this.global.process.env.DB_URI = databaseUrl(this.database)
        const { timezone } = context.docblockPragmas
        this.timezone = typeof timezone === 'string' ? timezone : undefined
    }

    async setup() {
        await withAdminClient(client => client.query(
            `CREATE DATABASE "${this.database}" TEMPLATE "${TEMPLATE_DATABASE}"`
        ))
        if (this.timezone) {
            this.hostTimezone = process.env.TZ
            process.env.TZ = this.timezone
        }

        return super.setup()
    }

    handleTestEvent = async (event: Circus.Event, state: Circus.State) => {
        if (event.name === 'test_done') event.test.errors.push(...takeRefused())
        if (event.name === 'run_finish') {
            // For a call made right after the last test, which is told of here beside the results of the tests.
            await new Promise(resolve => setImmediate(resolve))
            state.unhandledErrors.push(...takeRefused())
        }
    }

    async teardown() {
        if (this.timezone) {
            if (this.hostTimezone === undefined) Reflect.deleteProperty(process.env, 'TZ')
            else process.env.TZ = this.hostTimezone
        }
        await withAdminClient(client => client.query(`DROP DATABASE IF EXISTS "${this.database}" WITH (FORCE)`))
        await super.teardown()

        const [refused] = takeRefused()
        if (!refused) return
        refused.message += ' It came so late that jest hides the results of this file\'s tests until it is mocked.'
        throw refused
    }
}
