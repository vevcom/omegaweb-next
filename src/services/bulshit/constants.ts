import { createSelection } from '@/services/createSelection'
import type { SortKeys } from '@/lib/paging/sortedPageSelection'
import type { Bulshit, Prisma } from '@/prisma-generated-pn-types'

/** What every bulshit is shown to begin with. It is no part of the quote that is stored. */
export const bulshitOpening = 'Ryktes at'

export const bulshitFieldsToExpose = ['id', 'quote', 'timestamp'] as const satisfies (keyof Bulshit)[]
export const bulshitFilterSelection = createSelection([...bulshitFieldsToExpose])

export const bulshitPageOrder: SortKeys<
    Pick<Bulshit, 'timestamp' | 'id'>,
    Prisma.BulshitWhereInput,
    Prisma.BulshitOrderByWithRelationInput
> = [
    { cursor: 'timestamp', direction: 'desc', column: <At>(timestamp: At) => ({ timestamp }) },
    { cursor: 'id', direction: 'desc', column: <At>(id: At) => ({ id }) },
]
