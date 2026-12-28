import '@ow-server-only'
import { ServiceError } from '@/services/error'

/** The row a write of Prisma 8 gave, which gives none and does not fail when there was no row to write. */
export function orNotFound<Row>(row: Row | null): Row {
    if (row === null) throw new ServiceError('NOT FOUND', 'Fant ikke ressursen.')
    return row
}
