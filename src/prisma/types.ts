import type { Contract } from '@/prisma8-generated/contract.d'

// What the types of a service are made of, here so that a change of Prisma's paths is one line.
export type { Models } from '@/prisma8-generated/contract.d'
export type { Shape } from '@prisma/orm-postgres/components/runtime'

/** What a {@link Shape} keeps of a relation when only these fields of it are selected. */
export type Only<Fields extends readonly string[]> = { '+': Fields[number] }

export type ModelsOfContract = Contract['domain']['namespaces']['public']['models']
