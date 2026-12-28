import type { Prisma } from '@/prisma-generated-pn-types'

/** Every user, as a filter. Not `{}`, since Prisma leaves an empty filter out of an `OR` that has others. */
export const everyUserWhere = { id: { notIn: [] } } as const satisfies Prisma.UserWhereInput
