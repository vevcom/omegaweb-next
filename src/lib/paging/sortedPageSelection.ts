import '@ow-server-only'
import type { Page } from '@/lib/paging/types'

/**
 * One key a list is sorted by, ascending unless it says otherwise. `column` puts what it is given at the column of the key,
 * as `<At>(at: At) => ({ quota: { order: at } })`, so the order and the comparison with the cursor are of the same column.
 * The column is null for no row of the list, since a comparison leaves such a row out.
 */
type SortKey<Cursor, Where, OrderBy, Name extends keyof Cursor = keyof Cursor> = {
    [Key in Name]: {
        /** The value of the cursor the column is compared with. */
        cursor: Key,
        direction?: 'desc',
        column: {
            (direction: 'asc' | 'desc'): OrderBy,
            (value: Cursor[Key] | { gt: Cursor[Key] } | { lt: Cursor[Key] }): Where,
        },
    }
}[Name]

type AfterCursor<Where> = { OR?: { AND: Where[] }[] }

/** The keys a list is sorted by, first to last. The last is unique, such as the id, so that no two rows tie. */
export type SortKeys<Cursor, Where, OrderBy> = SortKey<Cursor, Where, OrderBy>[]

/**
 * The selection of a page of a sorted list, of the rows `ownWhere` lets in when it is given. The cursor holds the values
 * the last row shown was sorted by, and the page is the rows that come after those values, so it is the same when that
 * row has been deleted or has left the list.
 */
export function sortedPageSelection<Cursor, Where, OrderBy>(
    { cursor, pageSize }: Page<number, NoInfer<Cursor>>,
    keys: SortKeys<Cursor, Where, OrderBy>,
    ownWhere?: NoInfer<Where>,
): { where: { AND: (Where | AfterCursor<Where>)[] }, orderBy: OrderBy[], take: number } {
    const afterCursor = cursor === null ? {} : {
        OR: keys.map((key, index) => ({
            AND: [...keys.slice(0, index).map(earlier => equalTo(earlier, cursor)), after(key, cursor)],
        })),
    }
    return {
        where: { AND: ownWhere === undefined ? [afterCursor] : [ownWhere, afterCursor] },
        orderBy: orderByOf(keys),
        take: pageSize,
    }
}

export function orderByOf<Cursor, Where, OrderBy>(keys: SortKeys<Cursor, Where, OrderBy>): OrderBy[] {
    return keys.map(({ column, direction }) => column(direction ?? 'asc'))
}

function equalTo<Cursor, Where, OrderBy, Name extends keyof Cursor>(
    { column, cursor: name }: SortKey<Cursor, Where, OrderBy, Name>,
    cursor: Cursor,
) {
    return column(cursor[name])
}

function after<Cursor, Where, OrderBy, Name extends keyof Cursor>(
    { column, cursor: name, direction }: SortKey<Cursor, Where, OrderBy, Name>,
    cursor: Cursor,
) {
    return column(direction === 'desc' ? { lt: cursor[name] } : { gt: cursor[name] })
}
