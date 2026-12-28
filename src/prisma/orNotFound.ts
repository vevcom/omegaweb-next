import '@ow-server-only'
import { ServiceError } from '@/services/error'

/** The row a write of Prisma 8 gives, which gives none and does not fail when there was no row to write. */
export async function orNotFound<Row>(write: PromiseLike<Row | null>): Promise<Row> {
    const row = await write
    if (row === null) throw new ServiceError('NOT FOUND', 'Fant ikke ressursen.')
    return row
}
