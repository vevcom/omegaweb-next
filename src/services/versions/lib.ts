import type { BakedVersion } from './types'
import type { Page } from '@/lib/paging/types'

export const versionsLib = {
    ofPage,
} as const

/** A cursor that names no version gives nothing. */
function ofPage(versions: BakedVersion[], { cursor, pageSize }: Page<number, { version: string }>) {
    if (!cursor) return versions.slice(0, pageSize)
    const last = versions.findIndex(({ version }) => version === cursor.version)
    return last === -1 ? [] : versions.slice(last + 1, last + 1 + pageSize)
}
