import './onlyThisMachine'
import { TEMPLATE_DATABASE, databaseUrl, withAdminClient } from './testDatabase'
import { execSync } from 'child_process'

/**
 * Migrates and seeds the template database once, so a test file only has to copy it instead of
 * pushing the schema and seeding on its own.
 */
export default async function globalSetup() {
    if (!process.env.REDIS_URL) {
        console.warn('REDIS_URL is not set, so the tests of the shared cache in Redis are skipped.')
    }

    await withAdminClient(async client => {
        await client.query(`DROP DATABASE IF EXISTS "${TEMPLATE_DATABASE}" WITH (FORCE)`)
        await client.query(`CREATE DATABASE "${TEMPLATE_DATABASE}"`)
    })

    const env = {
        ...process.env,
        DB_URI: databaseUrl(TEMPLATE_DATABASE),
        IGNORE_SERVER_ONLY: 'true',
        // Prisma's and npm's own commands look for new versions of themselves otherwise.
        CHECKPOINT_DISABLE: '1',
        NO_UPDATE_NOTIFIER: '1',
    }
    try {
        execSync(`npx --no-install prisma db push --url ${env.DB_URI}`, { env, stdio: 'pipe' })
        execSync('npx --no-install tsx tests/seedTemplate.ts', { env, stdio: 'pipe' })
    } catch (error) {
        const { stdout, stderr } = error as { stdout?: Buffer, stderr?: Buffer }
        console.error(stdout?.toString(), stderr?.toString())
        throw error
    }
}
