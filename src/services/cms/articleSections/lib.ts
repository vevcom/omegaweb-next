import type { articleSectionAddressSchema } from './schemas'
import type { z } from 'zod'

export const articleSectionLib = {
    where,
} as const

/** An article section is addressed by id or by name. */
function where(params: z.infer<typeof articleSectionAddressSchema>) {
    return params.articleSectionId !== undefined ? { id: params.articleSectionId } : { name: params.articleSectionName }
}
