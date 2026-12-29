import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { flairOperations } from '@/services/flairs/operations'
import { userPrivateSelection } from '@/services/users/constants'
import { writtenAs } from 'tests/utils'
import { afterAll, beforeAll, describe, expect, test } from '@jest/globals'
import type { Permission } from '@/prisma-generated-pn-types'
import type { UserFiltered } from '@/services/users/types'

let user: UserFiltered

const sessionOf = (permissions: Permission[]) => Session.fromJsObject({ memberships: [], permissions, user })

const reorder = (flairIds: number[], session = sessionOf(['FLAIR_ADMIN'])) => flairOperations.reorder({
    data: { flairIds },
    session,
})

/** The flairs' ids by rank, as every page that shows flairs orders them. */
async function idsByRank() {
    const flairs = await prisma.flair.findMany({ orderBy: { rank: 'asc' }, select: { id: true, rank: true } })
    expect(flairs.map(flair => flair.rank)).toEqual(flairs.map((_, index) => index + 1))
    return flairs.map(flair => flair.id)
}

beforeAll(async () => {
    user = await prisma.user.create({
        data: {
            username: 'flairs-test',
            email: 'flairs-test@omega.ntnu.no',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
        select: userPrivateSelection,
    })
})

afterAll(async () => {
    await prisma.user.deleteMany({ where: { username: 'flairs-test' } })
})

describe('the flairs\' rank', () => {
    test('an order gives the flairs their ranks from first to last, rank 1 first', async () => {
        const ids = await idsByRank()
        expect(ids.length).toBeGreaterThan(2)

        const reversed = [...ids].reverse()
        await reorder(reversed)
        expect(await idsByRank()).toEqual(reversed)

        const firstToMiddle = [reversed[1], reversed[0], ...reversed.slice(2)]
        await reorder(firstToMiddle)
        expect(await idsByRank()).toEqual(firstToMiddle)
        const [shownFirst] = await flairOperations.readAll({ session: Session.empty() })
        expect(shownFirst.id).toBe(firstToMiddle[0])
    })

    test('an order is refused unless it is every flair once', async () => {
        const ids = await idsByRank()
        const [first, second, ...rest] = ids
        const unknown = Math.max(...ids) + 1000
        const refused = [
            [],
            [second, ...rest],
            [second, first, first, ...rest],
            [second, second, ...rest],
            [second, first, ...rest, unknown],
            [second, unknown, ...rest],
        ]

        for (const order of refused) {
            await expect(reorder(order)).rejects.toMatchObject({
                errorCode: 'BAD PARAMETERS',
                errors: [{ message: writtenAs(expect.stringContaining('Listen er endret')) }],
            })
        }
        expect(await idsByRank()).toEqual(ids)
    })

    test('an order is refused to a user without FLAIR_ADMIN and to a visitor', async () => {
        const ids = await idsByRank()
        const reversed = [...ids].reverse()

        await expect(reorder(reversed, sessionOf(['USERS_USE']))).rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
        await expect(reorder(reversed, Session.empty())).rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
        expect(await idsByRank()).toEqual(ids)
    })
})
