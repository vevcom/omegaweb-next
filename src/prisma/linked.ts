import '@ow-server-only'
import type { Contract } from '@/prisma8-generated/contract.d'

type ModelsOfContract = Contract['domain']['namespaces']['public']['models']

/** The relations of a model that always have a row, so one made optional in the schema no longer compiles here. */
type RequiredRelation<Model extends keyof ModelsOfContract> = {
    [Relation in keyof ModelsOfContract[Model]['relations']]:
        ModelsOfContract[Model]['relations'][Relation] extends { nullable: false } ? Relation : never
}[keyof ModelsOfContract[Model]['relations']]

/**
 * The row with the relations named, which are required ones and so always have a row. Prisma 8 types them as rows that may
 * be missing once they are included with a callback, also when all the callback does is `select`:
 * https://github.com/prisma/orm/pull/31396
 */
export function linked<
    Model extends keyof ModelsOfContract,
    Row extends object,
    Relation extends RequiredRelation<Model> & keyof Row,
>(model: Model, row: Row, ...relations: Relation[]): Linked<Row, Relation> {
    if (!isLinked(row, relations)) {
        throw new Error(`${model} has no ${relations.join(' or no ')}, which the schema requires.`)
    }
    return row
}

type Linked<Row, Relation extends keyof Row> = Row & { [Name in Relation]: NonNullable<Row[Name]> }

function isLinked<Row, Relation extends keyof Row>(row: Row, relations: Relation[]): row is Linked<Row, Relation> {
    return relations.every(relation => row[relation] !== null)
}
