import { searchCategories, searchCategoryNames, searchMaxLength } from './constants'
import { z } from 'zod'
import type { SearchCategory } from './constants'

export const searchParamsFieldSchemas = z.object({
    query: z.string().trim().max(searchMaxLength, `Kan være høyst ${searchMaxLength} tegn`),
    limit: z.number().int().min(1)
        .optional(),
    /** The names of the options switched on in the search of one category. */
    options: z.array(z.string()).optional(),
    /** The same for each category, in the search of them all. */
    categoryOptions: z.record(z.enum(searchCategoryNames), z.array(z.string()))
        .refine(areDeclared, 'Valget finnes ikke i søket.')
        .optional(),
    category: z.enum(searchCategoryNames).optional(),
})

function areDeclared(categoryOptions: Partial<Record<SearchCategory, string[]>>) {
    return searchCategoryNames.every(category => {
        const { options = {} } = searchCategories[category]
        return (categoryOptions[category] ?? []).every(name => Object.hasOwn(options, name))
    })
}
