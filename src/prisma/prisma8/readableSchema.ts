import { cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { join } from 'path'

const schema = './src/prisma/schema'
const copy = './generated/prisma8-schema'

/**
 * Prisma 8 refuses the partial unique indexes of a Prisma 7 schema (prisma/orm#31595), so it is handed a copy
 * of the schema without them. The database keeps them, and Prisma 7 owns them.
 */
export function schemaPrisma8Reads(): string {
    rmSync(copy, { recursive: true, force: true })
    cpSync(schema, copy, { recursive: true })
    for (const file of readdirSync(copy, { recursive: true, encoding: 'utf8' })) {
        if (!file.endsWith('.prisma')) continue
        const path = join(copy, file)
        writeFileSync(path, readFileSync(path, 'utf8').replace(/^ *@@unique\(.*\bwhere:.*\n/gm, ''))
    }
    return copy
}
