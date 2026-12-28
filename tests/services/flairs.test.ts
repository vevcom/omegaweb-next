import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { flairOperations } from '@/services/flairs/operations'
import { userPrivateSelection } from '@/services/users/constants'
import { svgFile } from 'tests/svgFile'
import { expectNotFound } from 'tests/expectNotFound'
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
                errors: [{ message: 'Listen er endret siden den ble lastet inn. Last inn siden på nytt og prøv igjen.' }],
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

describe('a flair', () => {
    const image = { imageName: 'Flairbilde', imageAlt: 'Et flairbilde', imageFile: svgFile() }
    const color = { red: 1, green: 2, blue: 3 }

    const create = (name: string) => flairOperations.create({
        data: { name, color, ...image },
        session: sessionOf(['FLAIR_ADMIN']),
    })

    test('that is deleted takes its image with it and leaves no gap in the rank', async () => {
        const before = await idsByRank()
        const [first, second, third] = [await create('Første'), await create('Andre'), await create('Tredje')]
        expect(await idsByRank()).toEqual([...before, first.id, second.id, third.id])

        await flairOperations.destroy({ params: { flairId: first.id }, session: sessionOf(['FLAIR_ADMIN']) })

        expect(await idsByRank()).toEqual([...before, second.id, third.id])
        expect(await prisma.image.count({ where: { id: first.imageId } })).toBe(0)
    })

    test('takes a new image, and keeps the name and colour an update does not name', async () => {
        const session = sessionOf(['FLAIR_ADMIN'])
        const { id: flairId, imageId } = await create('Med bilde')

        const newImage = await flairOperations.updateImage({ params: { flairId }, data: image, session })
        await flairOperations.update({ params: { flairId }, data: { name: 'Nytt navn' }, session })

        expect(await flairOperations.read({ params: { flairId }, session })).toMatchObject({
            name: 'Nytt navn', colorR: 1, colorG: 2, colorB: 3, image: { id: newImage.id, processedFiles: null },
        })
        expect(await prisma.image.count({ where: { id: imageId } })).toBe(0)
    })

    test('is given to a user and taken back, and doing either twice changes nothing', async () => {
        const session = sessionOf(['FLAIR_ADMIN', 'USERS_USE'])
        const flair = await create('Til en bruker')
        const params = { flairId: flair.id, userId: user.id }
        const read = () => flairOperations.readUserFlairs({ params: { userId: user.id }, session })

        await flairOperations.assignToUser({ params, session })
        expect(await flairOperations.assignToUser({ params, session })).toEqual(flair)
        expect(await read()).toMatchObject([{ ...flair, image: { id: flair.imageId, alt: image.imageAlt } }])

        await flairOperations.unAssignToUser({ params, session })
        expect(await read()).toEqual([])
        expect(await flairOperations.unAssignToUser({ params, session })).toEqual(flair)
    })

    test('is not given when it or the user is missing, but may be taken from a user who is gone', async () => {
        const session = sessionOf(['FLAIR_ADMIN', 'USERS_USE'])
        const params = { flairId: -1 }
        const [flairId] = await idsByRank()
        await expectNotFound(
            () => flairOperations.read({ params, session }),
            () => flairOperations.update({ params, data: { color }, session }),
            () => flairOperations.updateImage({ params, data: image, session }),
            () => flairOperations.destroy({ params, session }),
            () => flairOperations.assignToUser({ params: { flairId: -1, userId: user.id }, session }),
            () => flairOperations.assignToUser({ params: { flairId, userId: -1 }, session }),
            () => flairOperations.unAssignToUser({ params: { flairId: -1, userId: user.id }, session }),
        )
        expect(await flairOperations.unAssignToUser({ params: { flairId, userId: -1 }, session }))
            .toMatchObject({ id: flairId })
    })
})
