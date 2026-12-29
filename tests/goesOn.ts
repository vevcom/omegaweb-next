import { expect } from '@jest/globals'
import type { ReadPageInput } from '@/lib/paging/types'

const sameMoment = new Date('2099-01-01T12:00:00.123Z')

/** The moments of five rows. The last one made is the oldest, so an order by id alone puts it first. */
export const moments = [...Array.from({ length: 4 }, () => sameMoment), new Date('2099-01-01T12:00:00.122Z')]

/** That the second page goes on after the last row of the first, which is deleted between them. */
export async function expectToGoOn<Row extends { id: number }, Cursor, Details>({
    created, details, read, cursorOf, remove,
}: {
    /** Five rows of the {@link moments}, which come before every other. */
    created: { id: number }[],
    details: Details,
    /** The `internalCall` of the operation. */
    read: (args: { params: { paging: ReadPageInput<number, Cursor, Details> } }) => Promise<Row[]>,
    cursorOf: (row: Row) => Cursor,
    remove: (id: number) => Promise<unknown>,
}) {
    const [oldest, ...others] = created.map(({ id }) => id).sort((one, other) => other - one)

    const first = await read({ params: { paging: { page: { page: 0, cursor: null, pageSize: 2 }, details } } })
    const cursor = cursorOf(first[1])
    await remove(first[1].id)
    const second = await read({ params: { paging: { page: { page: 1, cursor, pageSize: 3 }, details } } })

    expect([...first, ...second].map(({ id }) => id)).toEqual([...others, oldest])
}
