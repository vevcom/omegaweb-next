/**
 * The row a required relation links to. Prisma 8 types it as one that may be missing once it is included with a
 * callback, also when all the callback does is `select`: https://github.com/prisma/orm/pull/31396
 */
export function linked<Row>(row: Row | null): Row {
    if (row === null) throw new Error('A required relation has no row.')
    return row
}
