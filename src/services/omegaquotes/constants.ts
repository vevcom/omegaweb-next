import type { OmegaQuote } from '@/prisma-generated-pn-types'

export const omegaQuoteFieldsToExpose = ['id', 'author', 'quote', 'timestamp'] as const satisfies (keyof OmegaQuote)[]
