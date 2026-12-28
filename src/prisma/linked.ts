import '@ow-server-only'
import type { Contract } from '@/prisma8-generated/contract.d'

type ModelsOfContract = Contract['domain']['namespaces']['public']['models']

/** The relations of a model that always have a row, so one made optional in the schema no longer compiles here. */
type RequiredRelation<Model extends keyof ModelsOfContract> = {
    [Relation in keyof ModelsOfContract[Model]['relations']]:
        ModelsOfContract[Model]['relations'][Relation] extends { nullable: false } ? Relation : never
}[keyof ModelsOfContract[Model]['relations']]

/**
 * The row a required relation links to. Prisma 8 types it as one that may be missing once it is included with a
 * callback, also when all the callback does is `select`: https://github.com/prisma/orm/pull/31396
 */
export function linked<Model extends keyof ModelsOfContract, Row>(
    model: Model,
    relation: RequiredRelation<Model>,
    row: Row | null,
): Row {
    if (row === null) throw new Error(`${model} has no ${String(relation)}, which the schema requires.`)
    return row
}
