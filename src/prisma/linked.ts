import '@ow-server-only'
import contractJson from '@/prisma8-generated/contract.json'
import type { ModelsOfContract } from './types'

/**
 * The row of the model with every relation the schema requires as one that has a row, also those of the rows it includes.
 * Prisma 8 types them as rows that may be missing once they are included with a callback, also when all the callback does
 * is `select`: https://github.com/prisma/orm/pull/31396
 */
export function linked<Model extends keyof ModelsOfContract, Row extends object>(
    model: Model,
    row: Row,
): Linked<Model, Row> {
    const read: unknown = row
    if (!isLinked<Model, Row>(model, read)) throw new Error(`${model} lacks a row the schema requires.`)
    return read
}

type Linked<Model extends keyof ModelsOfContract, Row> = {
    [Name in keyof Row]: Name extends keyof ModelsOfContract[Model]['relations']
        ? LinkedRelation<ModelsOfContract[Model]['relations'][Name], Row[Name]>
        : Row[Name]
}

/** What is no row, as a count or the result of `combine`, is left as it is. */
type LinkedRelation<Relation, Value> =
    Relation extends { to: { model: infer Target extends keyof ModelsOfContract } }
        ? Value extends readonly (infer Row)[] ? Linked<Target, Row>[]
            : Relation extends { cardinality: `${string}:1` }
                ? Value extends object ? Linked<Target, Value>
                    : Relation extends { nullable: false } ? Exclude<Value, null> : Value
                : Value
        : Value

type RelationOfModel = { nullable?: boolean, to: { model: string } }

const relationsByModel = new Map<string, [string, RelationOfModel][]>(
    Object.entries(contractJson.domain.namespaces.public.models)
        .map(([model, { relations }]) => [model, Object.entries(relations)])
)

function isLinked<Model extends keyof ModelsOfContract, Row>(model: Model, row: unknown): row is Linked<Model, Row> {
    return hasEveryRequiredRow(model, row)
}

function hasEveryRequiredRow(model: string, row: unknown): boolean {
    if (typeof row !== 'object' || row === null) return true
    return (relationsByModel.get(model) ?? []).every(([name, { nullable, to }]) => {
        const value: unknown = Reflect.get(row, name)
        if (value === null) return nullable !== false
        return Array.isArray(value)
            ? value.every(related => hasEveryRequiredRow(to.model, related))
            : hasEveryRequiredRow(to.model, value)
    })
}
