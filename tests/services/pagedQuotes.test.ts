import { prisma } from '@/prisma-pn-client-instance'
import { bulshitOperations } from '@/services/bulshit/operations'
import { omegaquoteOperations } from '@/services/omegaquotes/operations'
import { describe, expect, test } from '@jest/globals'

type Quote = { id: number, timestamp: Date }
type Paging = Parameters<typeof omegaquoteOperations.readPage.internalCall>[0]['params']['paging']

const sameMoment = new Date('2099-01-01T12:00:00.123Z')

/** The last one made is the oldest, so an order by id alone puts it first. */
const timestamps = [...Array.from({ length: 4 }, () => sameMoment), new Date('2099-01-01T12:00:00.122Z')]

describe('the next page goes on after the last row, also among rows of the same moment and once that row is deleted', () => {
    test('of the omegaquotes', async () => {
        const { id: userPosterId } = await createUser('quoter')
        const created = await prisma.omegaQuote.createManyAndReturn({
            data: timestamps.map(timestamp => ({ quote: 'q', author: 'a', userPosterId, timestamp })),
        })
        await expectToGoOn(
            created,
            paging => omegaquoteOperations.readPage.internalCall({ params: { paging } }),
            id => prisma.omegaQuote.delete({ where: { id } }),
        )
    })

    test('of the bulshit', async () => {
        const { id: bulshitPosterId } = await createUser('bulshitter')
        const created = await prisma.bulshit.createManyAndReturn({
            data: timestamps.map(timestamp => ({ quote: 'q', bulshitPosterId, timestamp })),
        })
        await expectToGoOn(
            created,
            paging => bulshitOperations.readPage.internalCall({ params: { paging } }),
            id => prisma.bulshit.delete({ where: { id } }),
        )
    })
})

async function expectToGoOn(
    created: Quote[],
    read: (paging: Paging) => Promise<Quote[]>,
    remove: (id: number) => Promise<unknown>,
) {
    const [oldest, ...others] = created.map(({ id }) => id).sort((one, other) => other - one)
    const newestFirst = [...others, oldest]
    const first = await read({ page: { page: 0, cursor: null, pageSize: 2 }, details: undefined })
    const { id, timestamp } = first[1]
    await remove(id)
    const second = await read({ page: { page: 1, cursor: { id, timestamp }, pageSize: 3 }, details: undefined })
    expect([...first, ...second].map(quote => quote.id)).toEqual(newestFirst)
}

function createUser(username: string) {
    return prisma.user.create({
        data: {
            username,
            email: `${username}@omega.ntnu.no`,
            firstname: 'Test',
            lastname: 'Testesen',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
    })
}
