import { bulshitOperations } from '@/services/bulshit/operations'
import { prisma } from '@/prisma-pn-client-instance'
import { beforeAll, describe, expect, test } from '@jest/globals'

let bulshitPosterId: number

beforeAll(async () => {
    const poster = await prisma.user.create({
        data: {
            username: 'ryktespreder',
            email: 'ryktespreder@example.com',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
    })
    bulshitPosterId = poster.id
})

describe('a bulshit is saved without the words the page puts before it', () => {
    test.each([
        ['hytta er solgt', 'hytta er solgt'],
        ['Ryktes at hytta er solgt', 'hytta er solgt'],
        ['  RYKTES  AT hytta er solgt', 'hytta er solgt'],
        ['Ryktes at ryktes at hytta er solgt', 'hytta er solgt'],
        ['det ryktes at hytta er solgt', 'det ryktes at hytta er solgt'],
        ['Ryktes atomkraft er trygt', 'Ryktes atomkraft er trygt'],
    ])('«%s»', async (typed, saved) => {
        await create(typed)

        expect(await prisma.bulshit.findFirst({ orderBy: { id: 'desc' } })).toMatchObject({ quote: saved })
    })

    test.each(['Ryktes at ', 'ryktes at'])('and is refused as empty when nothing else is typed, «%s»', async typed => {
        await expect(create(typed)).rejects.toMatchObject({
            errorCode: 'BAD DATA',
            parseError: { error: { issues: [{ path: ['quote'], message: 'Sitatet kan ikke være tomt' }] } },
        })
    })
})

function create(quote: string) {
    return bulshitOperations.create.internalCall({ params: { bulshitPosterId }, data: { quote } })
}
