import { Session } from '@/auth/session/Session'
import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { applicationOperations } from '@/services/applications/operations'
import { committeeParticipationOperations } from '@/services/applications/committeeParticipation/operations'
import { applicationPeriodOperations } from '@/services/applications/periods/operations'
import { userPrivateSelection } from '@/services/users/constants'
import { expectNotFound } from 'tests/expectNotFound'
import { createImageInCollectionAdministratedBy } from 'tests/imageCollections'
import { afterAll, beforeAll, describe, expect, test } from '@jest/globals'
import type { Permission } from '@/prisma-generated-pn-types'
import type { UserFiltered } from '@/services/users/types'

const day = 24 * 60 * 60 * 1000
const periodName = 'applications-test-period'
const otherPeriodName = 'applications-test-other-period'

let user: UserFiltered
let otherUser: UserFiltered
let periodId: number
let otherPeriodId: number
let participationOf: Record<'a' | 'b' | 'ofOtherUser' | 'ofOtherPeriod', number>
let committeeIds: number[]

const sessionOf = (permissions: Permission[], of = user) => Session.fromJsObject({ memberships: [], permissions, user: of })

async function createCommittee(shortName: string) {
    const latestOrder = await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })
    return prisma.committee.create({
        data: {
            name: shortName,
            shortName,
            group: { create: { groupType: 'COMMITTEE', order: latestOrder.order } },
            committeeArticle: { create: { name: shortName, coverImage: { create: {} } } },
            paragraph: { create: {} },
        },
        select: { id: true },
    })
}

/** The user's applications in the period, by committee participation, in priority order. */
async function priorities() {
    const applications = await applicationOperations.readForUser({
        params: { userId: user.id, periodId },
        session: sessionOf([]),
    })
    return applications
        .sort((one, other) => one.priority - other.priority)
        .map(application => [application.applicationPeriodCommitteeId, application.priority])
}

const apply = (participationId: number) => applicationOperations.create({
    params: { userId: user.id, committeeParticipationId: participationId },
    data: { text: 'Jeg vil være med' },
    session: sessionOf(['APPLICATION_USE']),
})

const prioritize = (committeeParticipationIds: number[], session = sessionOf(['APPLICATION_USE'])) => (
    applicationOperations.prioritize({ params: { userId: user.id, periodId }, data: { committeeParticipationIds }, session })
)

beforeAll(async () => {
    [user, otherUser] = await Promise.all(['applications-test', 'applications-test-other'].map(username => (
        prisma.user.create({
            data: {
                username,
                email: `${username}@omega.ntnu.no`,
                bioParagraph: { create: {} },
                ledgerAccount: { create: { type: 'USER' } },
            },
            select: userPrivateSelection,
        })
    )))
    const [committeeA, committeeB, committeeC] = await Promise.all([
        createCommittee('applications-test-a'),
        createCommittee('applications-test-b'),
        createCommittee('applications-test-c'),
    ])
    committeeIds = [committeeA.id, committeeB.id, committeeC.id]

    const period = await prisma.applicationPeriod.create({
        data: {
            name: periodName,
            startDate: new Date(Date.now() - day),
            endDate: new Date(Date.now() + day),
            endPriorityDate: new Date(Date.now() + 2 * day),
            committeesParticipating: {
                create: [committeeA.id, committeeB.id, committeeC.id].map(committeeId => ({
                    committee: { connect: { id: committeeId } },
                    paragraph: { create: {} },
                    videoLink: { create: {} },
                })),
            },
        },
        include: { committeesParticipating: true },
    })
    periodId = period.id
    const participationFor = (committeeId: number) => period.committeesParticipating
        .find(participation => participation.committeeId === committeeId)!.id
    const otherPeriod = await prisma.applicationPeriod.create({
        data: {
            name: otherPeriodName,
            startDate: period.startDate,
            endDate: period.endDate,
            endPriorityDate: period.endPriorityDate,
            committeesParticipating: {
                create: {
                    committee: { connect: { id: committeeA.id } },
                    paragraph: { create: {} },
                    videoLink: { create: {} },
                },
            },
        },
        include: { committeesParticipating: true },
    })
    otherPeriodId = otherPeriod.id
    participationOf = {
        a: participationFor(committeeA.id),
        b: participationFor(committeeB.id),
        ofOtherUser: participationFor(committeeC.id),
        ofOtherPeriod: otherPeriod.committeesParticipating[0].id,
    }
})

afterAll(async () => {
    await prisma.applicationPeriod.deleteMany({ where: { name: { in: [periodName, otherPeriodName] } } })
    await prisma.committee.deleteMany({ where: { id: { in: committeeIds } } })
    await prisma.user.deleteMany({ where: { username: { in: ['applications-test', 'applications-test-other'] } } })
})

describe('applications', () => {
    test('an application takes the next priority, and the user sets the order of their applications', async () => {
        await apply(participationOf.a)
        await apply(participationOf.b)
        expect(await priorities()).toEqual([[participationOf.a, 1], [participationOf.b, 2]])

        await prioritize([participationOf.b, participationOf.a])
        expect(await priorities()).toEqual([[participationOf.b, 1], [participationOf.a, 2]])

        await prioritize([participationOf.a, participationOf.b], sessionOf(['APPLICATION_ADMIN'], otherUser))
        expect(await priorities()).toEqual([[participationOf.a, 1], [participationOf.b, 2]])
    })

    test('an order is refused unless it is exactly the user\'s applications in the period', async () => {
        await applicationOperations.create({
            params: { userId: otherUser.id, committeeParticipationId: participationOf.ofOtherUser },
            data: { text: 'Jeg vil også være med' },
            session: sessionOf(['APPLICATION_USE'], otherUser),
        })
        const { a, b, ofOtherUser, ofOtherPeriod } = participationOf
        const refused = [[], [b], [b, a, a], [b, b], [b, a, ofOtherUser], [b, a, ofOtherPeriod], [b, ofOtherPeriod]]

        for (const order of refused) {
            await expect(prioritize(order)).rejects.toMatchObject({ errorCode: 'BAD PARAMETERS' })
        }
        expect(await priorities()).toEqual([[a, 1], [b, 2]])
    })

    test('an order is refused to another user and to a visitor, and outside the time to prioritize', async () => {
        const { a, b } = participationOf
        await expect(prioritize([b, a], sessionOf(['APPLICATION_USE'], otherUser)))
            .rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
        await expect(prioritize([b, a], Session.empty())).rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
        await expect(prioritize([b, a], sessionOf([]))).rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })

        const period = await prisma.applicationPeriod.findUniqueOrThrow({ where: { id: periodId } })
        const movePeriod = (data: { startDate?: Date, endPriorityDate?: Date }) => prisma.applicationPeriod.update({
            where: { id: periodId },
            data,
        })
        await movePeriod({ endPriorityDate: new Date(Date.now() - 1000) })
        await expect(prioritize([b, a])).rejects.toMatchObject({
            errorCode: 'BAD PARAMETERS',
            errors: [{ message: 'Prioriteringsfristen er ute.' }],
        })
        await movePeriod({ startDate: new Date(Date.now() + day / 2), endPriorityDate: period.endPriorityDate })
        await expect(prioritize([b, a])).rejects.toMatchObject({
            errorCode: 'BAD PARAMETERS',
            errors: [{ message: 'Søknadsperioden har ikke startet ennå.' }],
        })
        await movePeriod({ startDate: period.startDate })

        expect(await priorities()).toEqual([[a, 1], [b, 2]])
    })

    test('are read by the committee they are sent to, and counted for it and for the period', async () => {
        const session = sessionOf(['APPLICATION_ADMIN'])
        const applications = await committeeParticipationOperations.read({
            params: { participationId: participationOf.b },
            session,
        })
        expect(applications).toEqual([{
            priority: 2,
            text: 'Jeg vil være med',
            user: {
                firstname: user.firstname,
                lastname: user.lastname,
                email: 'applications-test@omega.ntnu.no',
                username: user.username,
                image: expect.objectContaining({ standardImage: 'DEFAULT_PROFILE_IMAGE' }),
            },
        }])

        const participations = await committeeParticipationOperations.readAll({
            params: { committeeId: committeeIds[0] },
            session,
        })
        expect(participations).toHaveLength(2)
        expect(participations).toEqual(expect.arrayContaining([
            expect.objectContaining({ participationId: participationOf.a, applicationCount: 1, isOpen: true }),
            expect.objectContaining({ participationId: participationOf.ofOtherPeriod, applicationCount: 0, isOpen: true }),
        ]))
        const numberIn = (name: string) => applicationPeriodOperations.readNumberOfApplications({
            params: { name },
            session: sessionOf(['APPLICATION_USE']),
        })
        expect(await numberIn(periodName)).toBe(3)
        expect(await numberIn(otherPeriodName)).toBe(0)
    })

    test('a period is read with the committees in it, each with its logo or the default one', async () => {
        const logoImageId = await createImageInCollectionAdministratedBy('applications-test-logo')
        await prisma.committee.update({ where: { id: committeeIds[1] }, data: { logoImageId } })
        const read = (name: string) => applicationPeriodOperations.read({
            params: { name },
            session: sessionOf(['APPLICATION_USE']),
        })

        expect(await read(otherPeriodName)).toMatchObject({
            name: otherPeriodName,
            committeesParticipating: [{
                id: participationOf.ofOtherPeriod,
                paragraph: { contentMd: '' },
                videoLink: { url: expect.any(String) },
                committee: { id: committeeIds[0], logoImage: { standardImage: 'DEFAULT_COMMITTEE_LOGO' } },
            }],
        })
        const { committeesParticipating } = await read(periodName)
        expect(committeesParticipating.find(({ id }) => id === participationOf.b)?.committee.logoImage.id).toBe(logoImageId)
    })

    test('deleting an application closes the gap behind it', async () => {
        await prioritize([participationOf.b, participationOf.a])
        await applicationOperations.destroy({
            params: { userId: user.id, committeeParticipationId: participationOf.b },
            session: sessionOf(['APPLICATION_USE']),
        })
        expect(await priorities()).toEqual([[participationOf.a, 1]])
    })

    test('applying needs APPLICATION_USE, even to apply for oneself', async () => {
        await expect(applicationOperations.create({
            params: { userId: user.id, committeeParticipationId: participationOf.b },
            data: { text: 'Jeg vil være med' },
            session: sessionOf([]),
        })).rejects.toThrow(Smorekopp)
        expect(await prisma.application.count({
            where: { userId: user.id, applicationPeriodCommitteeId: participationOf.b },
        })).toBe(0)
    })

    test('a committee leaving the period takes its applications with it, and the rest close ranks', async () => {
        await apply(participationOf.b)
        expect(await priorities()).toEqual([[participationOf.a, 1], [participationOf.b, 2]])

        await applicationPeriodOperations.update({
            params: { name: periodName },
            data: { participatingCommitteeIds: [committeeIds[1]] },
            session: sessionOf(['APPLICATION_ADMIN']),
        })
        expect(await priorities()).toEqual([[participationOf.b, 1]])
        expect(await prisma.committeeParticipationInApplicationPeriod.count({
            where: { applicationPeriodId: periodId },
        })).toBe(1)
    })

    test('their texts are removed once the time to prioritize is over, in that period alone', async () => {
        const remove = () => applicationPeriodOperations.removeAllApplicationTexts({
            params: { name: periodName },
            session: sessionOf(['APPLICATION_ADMIN']),
        })
        await expect(remove()).rejects.toMatchObject({ errorCode: 'DISSALLOWED' })

        await apply(participationOf.ofOtherPeriod)
        await prisma.applicationPeriod.update({
            where: { id: periodId },
            data: { endPriorityDate: new Date(Date.now() - 1000) },
        })
        await remove()
        expect(await prisma.application.findMany({
            where: { userId: user.id },
            orderBy: { applicationPeriodId: 'asc' },
            select: { applicationPeriodId: true, text: true },
        })).toEqual([
            { applicationPeriodId: periodId, text: 'SLETTET TEKST' },
            { applicationPeriodId: otherPeriodId, text: 'Jeg vil være med' },
        ])
    })

    test('one that does not exist is refused, and so is a period', async () => {
        const ofNoCommittee = { userId: user.id, committeeParticipationId: -1 }
        const params = { name: 'Finnes ikke' }

        await expectNotFound(
            () => applicationOperations.create.internalCall({ params: ofNoCommittee, data: { text: 'Tekst' } }),
            () => applicationOperations.update.internalCall({ params: ofNoCommittee, data: { text: 'Tekst' } }),
            () => applicationOperations.destroy.internalCall({ params: ofNoCommittee }),
            () => applicationPeriodOperations.read.internalCall({ params }),
            () => applicationPeriodOperations.update.internalCall({ params, data: {} }),
            () => applicationPeriodOperations.destroy.internalCall({ params }),
        )
    })

    test('the dates of a period stay in order through a partial update', async () => {
        const update = (data: { startDate?: Date, endPriorityDate?: Date }) => applicationPeriodOperations.update({
            params: { name: periodName },
            data,
            session: sessionOf(['APPLICATION_ADMIN']),
        })
        await expect(update({ startDate: new Date(Date.now() + 3 * day) })).rejects.toThrow(Smorekopp)
        await expect(update({ endPriorityDate: new Date() })).rejects.toThrow(Smorekopp)
        await expect(update({ endPriorityDate: new Date(Date.now() + 3 * day) })).resolves.toEqual({ name: periodName })
    })
})
