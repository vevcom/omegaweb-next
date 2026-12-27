import { createSelection } from '@/services/createSelection'
import type { SortKeys } from '@/lib/paging/sortedPageSelection'
import type { OmegaQuote, Prisma } from '@/prisma-generated-pn-types'

export const omegaQuoteFieldsToExpose = ['id', 'author', 'quote', 'timestamp'] as const satisfies (keyof OmegaQuote)[]
export const omegaQuoteFilterSelection = createSelection([...omegaQuoteFieldsToExpose])

export const omegaquotePageOrder: SortKeys<
    Pick<OmegaQuote, 'timestamp' | 'id'>,
    Prisma.OmegaQuoteWhereInput,
    Prisma.OmegaQuoteOrderByWithRelationInput
> = [
    { cursor: 'timestamp', direction: 'desc', column: <At>(timestamp: At) => ({ timestamp }) },
    { cursor: 'id', direction: 'desc', column: <At>(id: At) => ({ id }) },
]
