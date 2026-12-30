import type { Contract } from '@/prisma8-generated/contract.d'
import type { CollectionRowOf, HasRow, ModelAccessor, ModelCallbackTools } from '@prisma/orm-postgres/orm-client'

// What the types of a service are made of, here so that a change of Prisma's paths is one line.
export type { Models } from '@/prisma8-generated/contract.d'
export type { JsonValue } from '@prisma/orm-postgres/contract/types'
export type { Shape } from '@prisma/orm-postgres/components/runtime'

/** What a {@link Shape} keeps of a relation when only these fields of it are selected. */
export type Only<Fields extends readonly string[]> = { '+': Fields[number] }

/** A row as a fragment, or a function that makes a query, reads it. */
export type RowOf<Read extends (...args: never[]) => HasRow> = CollectionRowOf<ReturnType<Read>>

/** The fields of a model, as the callback of a `where` or an `orderBy` is given them. */
export type FieldsOf<Model extends keyof ModelsOfContract> = ModelAccessor<Contract, Model, 'public'>

/** What such a callback is handed beside the fields, as `fns` for a raw fragment. */
export type ToolsOf<Model extends keyof ModelsOfContract> = ModelCallbackTools<Contract, Model, 'public'>

export type ModelsOfContract = Contract['domain']['namespaces']['public']['models']
