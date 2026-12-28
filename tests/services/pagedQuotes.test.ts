import { prisma } from '@/prisma-pn-client-instance'
import { bulshitOperations } from '@/services/bulshit/operations'
import { omegaquoteOperations } from '@/services/omegaquotes/operations'
import { expectToGoOn, moments } from 'tests/goesOn'
import { describe, test } from '@jest/globals'

describe('the next page goes on after the last row, also among rows of the same moment and once that row is deleted', () => {
    test('of the omegaquotes', async () => {
        const { id: userPosterId } = await createUser('quoter')
        const created = await prisma.omegaQuote.createManyAndReturn({
            data: moments.map(timestamp => ({ quote: 'q', author: 'a', userPosterId, timestamp })),
        })
        await expectToGoOn({
            created,
            details: undefined,
            read: omegaquoteOperations.readPage.internalCall,
            cursorOf: ({ id, timestamp }) => ({ id, timestamp }),
            remove: id => prisma.omegaQuote.delete({ where: { id } }),
        })
    })

    test('of the bulshit', async () => {
        const { id: bulshitPosterId } = await createUser('bulshitter')
        const created = await prisma.bulshit.createManyAndReturn({
            data: moments.map(timestamp => ({ quote: 'q', bulshitPosterId, timestamp })),
        })
        await expectToGoOn({
            created,
            details: undefined,
            read: bulshitOperations.readPage.internalCall,
            cursorOf: ({ id, timestamp }) => ({ id, timestamp }),
            remove: id => prisma.bulshit.delete({ where: { id } }),
        })
    })
})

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
