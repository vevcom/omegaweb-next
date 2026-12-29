import { errorMessagesOf } from '@/lib/fields/issueMessage'
import { parseData } from '@/services/parseData'
import { z } from 'zod'
import type { FormValues } from './formStore'
import type { ErrorMessage } from '@/services/error'

/**
 * The issues that stand in the way of submitting the values of a form: those its data schema has
 * with them, parsed as the operation parses them.
 *
 * zod strips a key an object schema lacks, so a field with a misspelt name would be dropped
 * without a word. In development such a field is an issue too, once the schema has none.
 */
export function checkValues(dataSchema: z.ZodTypeAny, values: FormValues): ErrorMessage[] {
    const parsed = parseData(dataSchema, values)
    if (!parsed.success) return errorMessagesOf(parsed.error)
    if (process.env.NODE_ENV === 'production') return []

    const known: unknown = parsed.data
    if (typeof known !== 'object' || known === null || Array.isArray(known)) return []
    return Object.entries(values)
        .filter(([name, value]) => value !== undefined && !(name in known))
        .map(([name]) => ({ path: [name], message: `Dataskjemaet har ikke feltet «${name}».` }))
}

/**
 * The values at `keys` as a save of them would leave what is saved: a value the data schema reads
 * as no change, by making nothing of it, is what the form started from there, as an emptied select
 * over an account the save keeps.
 */
export function leftBySave(
    dataSchema: z.ZodTypeAny | undefined,
    values: FormValues,
    startedFrom: FormValues,
    keys: readonly string[],
): FormValues {
    const shape = isObjectSchema(dataSchema) ? dataSchema.shape : {}
    return keys.reduce((left, key) => {
        const schema: z.ZodTypeAny | undefined = shape[key]
        const value = values[key]
        if (schema === undefined || value === undefined) return left
        const parsed = schema.safeParse(value)
        return parsed.success && parsed.data === undefined ? { ...left, [key]: startedFrom[key] } : left
    }, values)
}

function isObjectSchema(schema: z.ZodTypeAny | undefined): schema is z.ZodObject<z.ZodRawShape> {
    return schema instanceof z.ZodObject
}
