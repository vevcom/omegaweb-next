import { norwegianErrorMap } from '@/lib/fields/norwegianErrorMap'
import type { z } from 'zod'

/**
 * How the data of an operation is parsed. The operation parses with it on the server and a form
 * with it in the browser, so the two cannot parse differently, nor say it differently.
 */
export function parseData<DataSchema extends z.ZodTypeAny>(
    dataSchema: DataSchema,
    data: unknown,
): z.SafeParseReturnType<z.input<DataSchema>, z.output<DataSchema>> {
    return dataSchema.safeParse(data, { errorMap: norwegianErrorMap })
}
