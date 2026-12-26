import { resolve } from 'node:path'

export const versionsFileName = 'versions.json'

export function versionsDirectory(): string {
    return process.env.VERSIONS_DIR ?? resolve(process.cwd(), 'versions')
}
