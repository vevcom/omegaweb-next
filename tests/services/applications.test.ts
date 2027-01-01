import { queriesWaitForALock, settled } from 'tests/eventLock'
import { insertTestUser } from 'tests/users'
import { Session } from '@/auth/session/Session'
import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { takeAdvisoryLockOnIds } from '@/lib/advisoryLocks'
import { applicationOperations } from '@/services/applications/operations'
import { committeeParticipationOperations } from '@/services/applications/committeeParticipation/operations'
import { applicationPeriodOperations } from '@/services/applications/periods/operations'
import { periodDatesMessage } from '@/services/applications/periods/schemas'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from '@jest/globals'
import type { Permission, Prisma } from '@/prisma-generated-pn-types'
import type { UserFiltered } from '@/services/users/types'

const day = 24 * 60 * 60 * 1000
const periodName = 'applications-test-period'
const otherPeriodName = 'applications-test-other-period'

let user: UserFiltered
let otherUser: UserFiltered
let periodId: number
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
async function priorities(ofPeriodId = periodId) {
    const applications = await applicationOperations.readForUser({
        params: { userId: user.id, periodId: ofPeriodId },
        session: sessionOf([]),
    })
    return applications
        .sort((one, other) => one.priority - other.priority)
        .map(application => [application.applicationPeriodCommitteeId, application.priority])
}

const apply = (participationId: number, tx?: Prisma.TransactionClient) => applicationOperations.create({
    prisma: tx,
    params: { userId: user.id, committeeParticipationId: participationId },
    data: { text: 'Jeg vil være med' },
    session: sessionOf(['APPLICATION_USE']),
})

const prioritize = (committeeParticipationIds: number[], session = sessionOf(['APPLICATION_USE'])) => (
    applicationOperations.prioritize({ params: { userId: user.id, periodId }, data: { committeeParticipationIds }, session })
)

/** Stands in for another request of the user, which has the lock on their priorities until the transaction is over. */
const holdPrioritiesOfUser = (tx: Prisma.TransactionClient) => takeAdvisoryLockOnIds(tx, 'applicationsOfUser', [user.id])

beforeAll(async () => {
    [user, otherUser] = await Promise.all(['applications-test', 'applications-test-other'].map(username => (
        insertTestUser(username)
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

describe('a user who applies in two periods', () => {
    afterEach(() => prisma.application.deleteMany({ where: { userId: user.id } }))

    test('has priorities of their own in each, also when an application in one of them is deleted', async () => {
        const { a, b, ofOtherPeriod } = participationOf
        const otherPeriod = await prisma.applicationPeriod.findUniqueOrThrow({ where: { name: otherPeriodName } })
        await apply(a)
        await apply(b)
        await apply(ofOtherPeriod)
        expect(await priorities(otherPeriod.id)).toEqual([[ofOtherPeriod, 1]])

        await applicationOperations.destroy({
            params: { userId: user.id, committeeParticipationId: a },
            session: sessionOf(['APPLICATION_USE']),
        })
        expect(await priorities()).toEqual([[b, 1]])
        expect(await priorities(otherPeriod.id)).toEqual([[ofOtherPeriod, 1]])
    })
})

describe('requests of one user at the same moment', () => {
    const deleteApplications = () => prisma.application.deleteMany({ where: { userId: user.id } })
    const destroy = (committeeParticipationId: number) => applicationOperations.destroy({
        params: { userId: user.id, committeeParticipationId },
        session: sessionOf(['APPLICATION_USE']),
    })
    afterEach(deleteApplications)

    test('applications to different committees are all saved, each with its own priority', async () => {
        const { a, b, ofOtherUser } = participationOf
        for (const participationIds of Array.from({ length: 10 }, () => [[a, b], [a, b, ofOtherUser]]).flat()) {
            await Promise.all(participationIds.map(participationId => apply(participationId)))

            const saved = await priorities()
            expect(new Set(saved.map(([participationId]) => participationId))).toEqual(new Set(participationIds))
            expect(saved.map(([, priority]) => priority)).toEqual(participationIds.map((_, index) => index + 1))
            await deleteApplications()
        }
    })

    test('two applications to the same committee are saved as one, and the other is refused', async () => {
        const sent = await Promise.allSettled([apply(participationOf.a), apply(participationOf.a)])

        expect(sent.filter(({ status }) => status === 'fulfilled')).toHaveLength(1)
        expect(sent.find(({ status }) => status === 'rejected')).toMatchObject({
            reason: { errorCode: 'DUPLICATE', errors: [{ message: 'Dette finnes allerede.' }] },
        })
        expect(await priorities()).toEqual([[participationOf.a, 1]])
    })

    test('an application sent while another is being deleted leaves no gap in the priorities', async () => {
        const { a, b, ofOtherUser } = participationOf
        await apply(a)
        await apply(b)

        const { sent } = await prisma.$transaction(async tx => {
            await applicationOperations.destroy({
                prisma: tx,
                params: { userId: user.id, committeeParticipationId: a },
                session: sessionOf(['APPLICATION_USE']),
            })
            const sending = apply(ofOtherUser)
            await Promise.race([sending, queriesWaitForALock(1)])
            return { sent: sending }
        })
        await sent

        expect(await priorities()).toEqual([[b, 1], [ofOtherUser, 2]])
    })

    test('two applications being deleted are both deleted, and the one left is the first', async () => {
        const { a, b, ofOtherUser } = participationOf
        for (const participationIds of Array.from({ length: 10 }, () => [a, b])) {
            await apply(a)
            await apply(b)
            await apply(ofOtherUser)
            await Promise.all(participationIds.map(destroy))

            expect(await priorities()).toEqual([[ofOtherUser, 1]])
            await deleteApplications()
        }
    })

    test('two orders are both saved, and the one sent last stands', async () => {
        const { a, b, ofOtherUser } = participationOf
        await apply(a)
        await apply(b)
        await apply(ofOtherUser)

        // The middle application is held, so that without the lock each order has the one the other needs next.
        const { orders } = await prisma.$transaction(async tx => {
            await tx.application.updateMany({
                where: { userId: user.id, applicationPeriodCommitteeId: b },
                data: { text: 'Holdt' },
            })
            const first = prioritize([a, b, ofOtherUser])
            await queriesWaitForALock(1)
            const last = prioritize([ofOtherUser, b, a])
            await queriesWaitForALock(2)
            return { orders: [first, last] }
        })
        await Promise.all(orders)

        expect(await priorities()).toEqual([[ofOtherUser, 1], [b, 2], [a, 3]])
    })
})

describe('a period changed while others are at work in it', () => {
    const changedPeriodName = 'applications-test-changed-period'
    let changedPeriodId: number
    let leaving: number
    let staying: number
    let alsoStaying: number

    beforeEach(async () => {
        const period = await prisma.applicationPeriod.create({
            data: {
                name: changedPeriodName,
                startDate: new Date(Date.now() - day),
                endDate: new Date(Date.now() + day),
                endPriorityDate: new Date(Date.now() + 2 * day),
                committeesParticipating: {
                    create: committeeIds.map(committeeId => ({
                        committee: { connect: { id: committeeId } },
                        paragraph: { create: {} },
                        videoLink: { create: {} },
                    })),
                },
            },
            include: { committeesParticipating: { orderBy: { committeeId: 'asc' } } },
        })
        changedPeriodId = period.id
        const inOrder = [...committeeIds].sort((one, other) => one - other)
        ;[leaving, staying, alsoStaying] = committeeIds.map(id => period.committeesParticipating[inOrder.indexOf(id)].id)
    })
    afterEach(() => prisma.applicationPeriod.deleteMany({ where: { id: changedPeriodId } }))

    const session = () => sessionOf(['APPLICATION_USE'])
    const change = (
        data: { name?: string, endDate?: Date, endPriorityDate?: Date, participatingCommitteeIds?: number[] },
        tx?: Prisma.TransactionClient,
    ) => applicationPeriodOperations.update({
        prisma: tx,
        params: { name: changedPeriodName },
        data,
        session: sessionOf(['APPLICATION_ADMIN']),
    })
    const removeCommittee = (tx?: Prisma.TransactionClient) => (
        change({ participatingCommitteeIds: committeeIds.slice(1) }, tx)
    )
    const destroyPeriod = (tx?: Prisma.TransactionClient) => applicationPeriodOperations.destroy({
        prisma: tx,
        params: { name: changedPeriodName },
        session: sessionOf(['APPLICATION_ADMIN']),
    })
    const removeTexts = (tx?: Prisma.TransactionClient) => applicationPeriodOperations.removeAllApplicationTexts({
        prisma: tx,
        params: { name: changedPeriodName },
        session: sessionOf(['APPLICATION_ADMIN']),
    })
    const textsInPeriod = async () => (await prisma.application.findMany({
        where: { applicationPeriodId: changedPeriodId },
        select: { text: true },
    })).map(({ text }) => text)
    const passDeadline = () => prisma.applicationPeriod.update({
        where: { id: changedPeriodId },
        data: { endPriorityDate: new Date(Date.now() - 1000) },
    })
    const periodsLeft = () => prisma.applicationPeriod.count({ where: { id: changedPeriodId } })
    const destroy = (committeeParticipationId: number, tx?: Prisma.TransactionClient) => applicationOperations.destroy({
        prisma: tx,
        params: { userId: user.id, committeeParticipationId },
        session: session(),
    })
    const participatingCommittees = async () => {
        const participations = await prisma.committeeParticipationInApplicationPeriod.findMany({
            where: { applicationPeriodId: changedPeriodId },
            select: { committeeId: true },
        })
        return new Set(participations.map(participation => participation.committeeId))
    }
    const order = (committeeParticipationIds: number[]) => applicationOperations.prioritize({
        params: { userId: user.id, periodId: changedPeriodId },
        data: { committeeParticipationIds },
        session: session(),
    })
    /** Starts the second while the first is made but not committed, and gives what became of the second. */
    const during = async <Result>(
        first: (tx: Prisma.TransactionClient) => Promise<unknown>,
        second: () => Promise<Result>,
    ) => {
        const { sent } = await prisma.$transaction(async tx => {
            await first(tx)
            const sending = settled(second())
            await Promise.race([sending, queriesWaitForALock(1)])
            return { sent: sending }
        })
        return await sent
    }

    test('an application sent meanwhile gets the priority after the ones that are left', async () => {
        await apply(leaving)
        await apply(staying)

        expect(await during(removeCommittee, () => apply(alsoStaying))).toMatchObject({ ok: true })
        expect(await priorities(changedPeriodId)).toEqual([[staying, 1], [alsoStaying, 2]])
    })

    test('an application deleted meanwhile does not have the change refused', async () => {
        await apply(leaving)
        await apply(staying)
        await apply(alsoStaying)

        expect(await during(tx => destroy(staying, tx), removeCommittee)).toMatchObject({ ok: true })
        expect(await priorities(changedPeriodId)).toEqual([[alsoStaying, 1]])
    })

    test('an order and the change are both saved when the order came first', async () => {
        await apply(leaving)
        await apply(staying)
        await apply(alsoStaying)

        // The middle application is held, so that without the lock each has an application the other needs next.
        const { sent } = await prisma.$transaction(async tx => {
            await tx.application.updateMany({
                where: { applicationPeriodCommitteeId: staying },
                data: { text: 'Holdt' },
            })
            const ordering = order([alsoStaying, staying, leaving])
            await queriesWaitForALock(1)
            const changing = removeCommittee()
            await queriesWaitForALock(2)
            return { sent: [ordering, changing] }
        })
        await Promise.all(sent)

        expect(await priorities(changedPeriodId)).toEqual([[alsoStaying, 1], [staying, 2]])
    })

    test('an order that waits for another request of the user holds the change back, and both are saved', async () => {
        await apply(leaving)
        await apply(staying)
        await apply(alsoStaying)

        // The order is first in line for the user's lock. Did it not hold the participations by then, the change would
        // take them and wait behind it, and each would have what the other needs next.
        const { sent } = await prisma.$transaction(async tx => {
            await holdPrioritiesOfUser(tx)
            const ordering = settled(order([alsoStaying, staying, leaving]))
            await queriesWaitForALock(1)
            const changing = settled(removeCommittee())
            await queriesWaitForALock(2)
            return { sent: [ordering, changing] }
        })

        expect(await Promise.all(sent)).toMatchObject([{ ok: true }, { ok: true }])
        expect(await priorities(changedPeriodId)).toEqual([[alsoStaying, 1], [staying, 2]])
    })

    test('an order of applications that are no longer all there is refused as out of date', async () => {
        await apply(leaving)
        await apply(staying)
        await apply(alsoStaying)

        expect(await during(removeCommittee, () => order([alsoStaying, staying, leaving]))).toMatchObject({
            ok: false,
            error: {
                errorCode: 'BAD PARAMETERS',
                errors: [{ message: 'Listen er endret siden den ble lastet inn. Last inn siden på nytt og prøv igjen.' }],
            },
        })
        expect(await priorities(changedPeriodId)).toEqual([[staying, 1], [alsoStaying, 2]])
    })

    test('who applies to the committee just before it leaves has no gap after it', async () => {
        await apply(staying)

        expect(await during(async tx => {
            await apply(leaving, tx)
            await apply(alsoStaying, tx)
        }, removeCommittee)).toMatchObject({ ok: true })
        expect(await priorities(changedPeriodId)).toEqual([[staying, 1], [alsoStaying, 2]])
    })

    test('an application to the committee waits and is refused, and holds up no other of the user', async () => {
        const { sent } = await prisma.$transaction(async tx => {
            await removeCommittee(tx)
            const sending = settled(apply(leaving))
            await queriesWaitForALock(1)
            await apply(staying)
            return { sent: sending }
        })

        expect(await sent).toMatchObject({ ok: false, error: { errorCode: 'NOT FOUND' } })
        expect(await priorities(changedPeriodId)).toEqual([[staying, 1]])
    })

    test('a change of one deadline is judged on the other as a change at the same moment leaves it', async () => {
        const inDays = (days: number) => new Date(Date.now() + days * day)

        expect(await during(
            tx => change({ endDate: inDays(1.75) }, tx),
            () => change({ endPriorityDate: inDays(1.5) }),
        )).toMatchObject({
            ok: false,
            error: { errorCode: 'BAD PARAMETERS', errors: [{ message: periodDatesMessage }] },
        })
        expect(await during(
            tx => change({ endPriorityDate: inDays(3) }, tx),
            () => change({ endDate: inDays(2.5) }),
        )).toMatchObject({ ok: true })
    })

    test('a change of only the committees and one that also renames the period are both saved', async () => {
        const [, added, removedLast] = committeeIds
        await prisma.committeeParticipationInApplicationPeriod.deleteMany({
            where: { applicationPeriodId: changedPeriodId, committeeId: added },
        })
        await apply(leaving)

        // The first waits for the applicant with the leaving committee in hand. Did it not hold the period by then, the
        // other would take that and wait for the committee, and the first would need the period to add one to it.
        const { sent } = await prisma.$transaction(async tx => {
            await holdPrioritiesOfUser(tx)
            const swapping = settled(change({ participatingCommitteeIds: [added, removedLast] }))
            await queriesWaitForALock(1)
            const renaming = settled(change({ name: `${changedPeriodName}-renamed`, participatingCommitteeIds: [added] }))
            await queriesWaitForALock(2)
            return { sent: [swapping, renaming] }
        })

        expect(await Promise.all(sent)).toMatchObject([{ ok: true }, { ok: true }])
        expect(await participatingCommittees()).toEqual(new Set([added]))
    })

    test('two changes that add the same committees in opposite order are both saved', async () => {
        const [first, held, last] = committeeIds
        await prisma.committeeParticipationInApplicationPeriod.deleteMany({
            where: { applicationPeriodId: changedPeriodId },
        })

        // The committee one of them adds in between is held, so that did they not wait for the period, each would have
        // added the committee the other adds next.
        const { sent } = await prisma.$transaction(async tx => {
            await tx.$queryRaw`SELECT id FROM "Committee" WHERE id = ${held} FOR UPDATE`
            const adding = settled(change({ participatingCommitteeIds: [first, held, last] }))
            await queriesWaitForALock(1)
            const addingInOppositeOrder = settled(change({ participatingCommitteeIds: [last, first] }))
            await queriesWaitForALock(2)
            return { sent: [adding, addingInOppositeOrder] }
        })

        expect(await Promise.all(sent)).toMatchObject([{ ok: true }, { ok: true }])
        expect(await participatingCommittees()).toEqual(new Set([first, last]))
    })

    test('a committee takes its paragraph and link with it when it leaves, and the period those of the others', async () => {
        const participations = await prisma.committeeParticipationInApplicationPeriod.findMany({
            where: { applicationPeriodId: changedPeriodId },
            select: { paragraphId: true, videoLinkId: true },
        })
        const cmsPartsLeft = async () => ({
            paragraphs: await prisma.cmsParagraph.count({
                where: { id: { in: participations.map(({ paragraphId }) => paragraphId) } },
            }),
            links: await prisma.cmsLink.count({
                where: { id: { in: participations.map(({ videoLinkId }) => videoLinkId) } },
            }),
        })
        expect(await cmsPartsLeft()).toEqual({ paragraphs: 3, links: 3 })

        await removeCommittee()
        expect(await cmsPartsLeft()).toEqual({ paragraphs: 2, links: 2 })

        await destroyPeriod()
        expect(await cmsPartsLeft()).toEqual({ paragraphs: 0, links: 0 })
    })

    test('an application being deleted and the removal of its committee both go through', async () => {
        await apply(leaving)
        await apply(staying)

        // The applicant is first in line for the user's lock. Did they not hold the participation by then, the change
        // would take it and wait behind them, and each would have what the other needs next.
        const { sent } = await prisma.$transaction(async tx => {
            await holdPrioritiesOfUser(tx)
            const deleting = settled(destroy(leaving))
            await queriesWaitForALock(1)
            const changing = settled(removeCommittee())
            await queriesWaitForALock(2)
            return { sent: [deleting, changing] }
        })

        expect(await Promise.all(sent)).toMatchObject([{ ok: true }, { ok: true }])
        expect(await priorities(changedPeriodId)).toEqual([[staying, 1]])
    })

    test('an application being deleted and the deletion of the period both go through', async () => {
        // The period lets its committees go from the first, and the applicant closes ranks from the last. The middle
        // application is held, so that without the lock each has an application the other needs next.
        const [first, middle, last] = [leaving, staying, alsoStaying].sort((one, other) => one - other)
        await apply(last)
        await apply(middle)
        await apply(first)

        const { sent } = await prisma.$transaction(async tx => {
            await tx.application.updateMany({
                where: { applicationPeriodCommitteeId: middle },
                data: { text: 'Holdt' },
            })
            const deleting = settled(destroy(last))
            await queriesWaitForALock(1)
            const deletingPeriod = settled(destroyPeriod())
            await queriesWaitForALock(2)
            return { sent: [deleting, deletingPeriod] }
        })

        expect(await Promise.all(sent)).toMatchObject([{ ok: true }, { ok: true }])
        expect(await periodsLeft()).toBe(0)
    })

    test('an order under way at the deadline is saved, and the texts are removed after it', async () => {
        // The texts go in the order the applications were made, and the order is the other way round. The middle
        // application is held, so that without the lock each has an application the other needs next.
        await apply(leaving)
        await apply(staying)
        await apply(alsoStaying)

        const { sent } = await prisma.$transaction(async tx => {
            await tx.application.updateMany({
                where: { applicationPeriodCommitteeId: staying },
                data: { text: 'Holdt' },
            })
            const ordering = settled(order([alsoStaying, staying, leaving]))
            await queriesWaitForALock(1)
            await passDeadline()
            const removingTexts = settled(removeTexts())
            await queriesWaitForALock(2)
            return { sent: [ordering, removingTexts] }
        })

        expect(await Promise.all(sent)).toMatchObject([{ ok: true }, { ok: true }])
        expect(await priorities(changedPeriodId)).toEqual([[alsoStaying, 1], [staying, 2], [leaving, 3]])
        expect(await textsInPeriod()).toEqual(Array(3).fill('SLETTET TEKST'))
    })

    test('an edit sent before the deadline does not put a text back after the texts are removed', async () => {
        await apply(staying)

        // The period is closed in the transaction that removes the texts, so an edit that reads the deadline before
        // that is committed still finds the period open.
        const closeAndRemoveTexts = async (tx: Prisma.TransactionClient) => {
            const deadline = new Date(Date.now() - 1000)
            await change({ endDate: deadline, endPriorityDate: deadline }, tx)
            await removeTexts(tx)
        }
        const edit = () => applicationOperations.update({
            params: { userId: user.id, committeeParticipationId: staying },
            data: { text: 'Jeg vil fortsatt være med' },
            session: session(),
        })
        expect(await during(closeAndRemoveTexts, edit)).toMatchObject({
            ok: false,
            error: { errorCode: 'BAD PARAMETERS', errors: [{ message: 'Søknadsperioden er over.' }] },
        })
        expect(await textsInPeriod()).toEqual(['SLETTET TEKST'])
    })

    test('the texts are not removed when the period is opened again meanwhile', async () => {
        await apply(staying)
        await passDeadline()

        const reopen = (tx: Prisma.TransactionClient) => change({ endPriorityDate: new Date(Date.now() + 2 * day) }, tx)
        expect(await during(reopen, () => removeTexts())).toMatchObject({
            ok: false,
            error: {
                errorCode: 'DISSALLOWED',
                errors: [{ message: 'Du kan ikke fjerne søknadstekster før prioriteringsfristen er ute.' }],
            },
        })
        expect(await textsInPeriod()).toEqual(['Jeg vil være med'])
    })

    test('what an applicant sends while the period is being deleted is refused, since it is gone', async () => {
        const requests = [() => destroy(staying), () => order([staying, leaving]), () => apply(alsoStaying)]
        await apply(leaving)
        await apply(staying)

        const { sent } = await prisma.$transaction(async tx => {
            await destroyPeriod(tx)
            const sending = requests.map(request => settled(request()))
            await queriesWaitForALock(requests.length)
            return { sent: sending }
        })

        expect(await Promise.all(sent)).toMatchObject(requests.map(() => ({
            ok: false,
            error: { errorCode: 'NOT FOUND', errors: [{ message: 'Fant ikke ressursen.' }] },
        })))
        expect(await periodsLeft()).toBe(0)
    })

    test('a change of the period waits for its deletion, and is refused since it is gone', async () => {
        // The deletion waits for an application being made. Did it not hold the period itself by then, the change would
        // take that and wait for the committee, and each would have what the other needs next.
        const { sent } = await prisma.$transaction(async tx => {
            await apply(leaving, tx)
            const deletingPeriod = settled(destroyPeriod())
            await queriesWaitForALock(1)
            const changing = settled(change({
                name: `${changedPeriodName}-renamed`,
                participatingCommitteeIds: committeeIds.slice(1),
            }))
            await queriesWaitForALock(2)
            return { sent: [deletingPeriod, changing] }
        })

        expect(await Promise.all(sent)).toMatchObject([{ ok: true }, { ok: false, error: { errorCode: 'NOT FOUND' } }])
        expect(await periodsLeft()).toBe(0)
    })

    test('a change of only the committees just before the period is deleted has neither refused', async () => {
        const [, added, staysAsWell] = committeeIds
        await prisma.committeeParticipationInApplicationPeriod.deleteMany({
            where: { applicationPeriodId: changedPeriodId, committeeId: added },
        })
        await apply(leaving)

        // The change waits for the applicant with the leaving committee in hand. Did it not hold the period by then, the
        // deletion would take that and wait for the committee, and the change would need the period to add one to it.
        const { sent } = await prisma.$transaction(async tx => {
            await holdPrioritiesOfUser(tx)
            const swapping = settled(change({ participatingCommitteeIds: [added, staysAsWell] }))
            await queriesWaitForALock(1)
            const deletingPeriod = settled(destroyPeriod())
            await queriesWaitForALock(2)
            return { sent: [swapping, deletingPeriod] }
        })

        expect(await Promise.all(sent)).toMatchObject([{ ok: true }, { ok: true }])
        expect(await periodsLeft()).toBe(0)
    })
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

    test('a committee\'s periods and the applications to it are read with the name of the period', async () => {
        const session = sessionOf(['APPLICATION_ADMIN'])
        const periods = await committeeParticipationOperations.readAll({
            params: { committeeId: committeeIds[0] },
            session,
        })
        expect(new Map(periods.map(period => [period.participationId, period.name]))).toEqual(new Map([
            [participationOf.a, periodName],
            [participationOf.ofOtherPeriod, otherPeriodName],
        ]))

        await expect(committeeParticipationOperations.read({
            params: { committeeId: committeeIds[0], participationId: participationOf.a },
            session,
        })).resolves.toMatchObject({
            committeeName: 'applications-test-a',
            periodName,
            applications: [{ text: 'Jeg vil være med', user: { username: user.username } }],
        })
        await expect(committeeParticipationOperations.read({
            params: { committeeId: committeeIds[0], participationId: participationOf.ofOtherPeriod },
            session,
        })).resolves.toEqual({
            committeeName: 'applications-test-a',
            periodName: otherPeriodName,
            applications: [],
        })
    })

    test.each([
        ['an administrator', () => sessionOf(['APPLICATION_ADMIN'])],
        ['a visitor', () => Session.empty()],
    ])('a committee\'s period is not found under another committee, for %s', async (_, session) => {
        await expect(committeeParticipationOperations.read({
            params: { committeeId: committeeIds[1], participationId: participationOf.a },
            session: session(),
        })).rejects.toMatchObject({ errorCode: 'NOT FOUND' })
    })

    test('deleting an application closes the gap behind it', async () => {
        await prioritize([participationOf.b, participationOf.a])
        await applicationOperations.destroy({
            params: { userId: user.id, committeeParticipationId: participationOf.b },
            session: sessionOf(['APPLICATION_USE']),
        })
        expect(await priorities()).toEqual([[participationOf.a, 1]])
    })

    test('the applications to each committee of a period are counted for APPLICATION_ADMIN alone', async () => {
        const read = (permissions: Permission[]) => applicationPeriodOperations.readApplicationCounts({
            params: { name: periodName },
            session: sessionOf(permissions),
        })
        const counts = await read(['APPLICATION_ADMIN'])
        expect(new Map(counts.map(({ name, applicationCount }) => [name, applicationCount]))).toEqual(new Map([
            ['applications-test-a', 1],
            ['applications-test-b', 0],
            ['applications-test-c', 1],
        ]))
        expect(new Set(counts.map(({ committeeId }) => committeeId))).toEqual(new Set(committeeIds))
        await expect(read(['APPLICATION_USE'])).rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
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

    test('a pensioned committee is not put into a period, and stays in one it takes part in', async () => {
        const session = sessionOf(['APPLICATION_ADMIN'])
        const [, stays, pensionedOutside] = committeeIds
        await prisma.group.updateMany({
            where: { committee: { id: { in: [stays, pensionedOutside] } } },
            data: { pensioned: true },
        })
        const update = (participatingCommitteeIds: number[]) => applicationPeriodOperations.update({
            params: { name: periodName },
            data: { participatingCommitteeIds },
            session,
        })
        const refusal = {
            errorCode: 'BAD PARAMETERS',
            errors: [{ message: 'En pensjonert komité kan ikke legges til i en søknadsperiode.' }],
        }

        await expect(update([stays, pensionedOutside])).rejects.toMatchObject(refusal)
        await expect(applicationPeriodOperations.create({
            data: {
                name: 'applications-test-pensioned',
                startDate: new Date(Date.now()),
                endDate: new Date(Date.now() + day),
                endPriorityDate: new Date(Date.now() + day),
                participatingCommitteeIds: [pensionedOutside],
            },
            session,
        })).rejects.toMatchObject(refusal)
        expect(await prisma.applicationPeriod.count({ where: { name: 'applications-test-pensioned' } })).toBe(0)

        await expect(update([stays])).resolves.toEqual({ name: periodName })
        expect(await priorities()).toEqual([[participationOf.b, 1]])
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

describe('an application outside the time of its period', () => {
    const notStarted = {
        errorCode: 'BAD PARAMETERS',
        errors: [{ message: 'Søknadsperioden har ikke startet ennå.' }],
    }
    const over = {
        errorCode: 'BAD PARAMETERS',
        errors: [{ message: 'Søknadsperioden er over.' }],
    }
    const text = 'En ny tekst'

    const movePeriod = (startsInDays: number, endsInDays: number) => prisma.applicationPeriod.update({
        where: { name: otherPeriodName },
        data: {
            startDate: new Date(Date.now() + startsInDays * day),
            endDate: new Date(Date.now() + endsInDays * day),
            endPriorityDate: new Date(Date.now() + 4 * day),
        },
    })
    const applicationOfUser = () => ({
        params: { userId: user.id, committeeParticipationId: participationOf.ofOtherPeriod },
        session: sessionOf(['APPLICATION_USE']),
    })
    const update = (data: { text?: string }) => applicationOperations.update({ ...applicationOfUser(), data })
    const destroy = () => applicationOperations.destroy(applicationOfUser())
    const textsInPeriod = async () => (await prisma.application.findMany({
        where: { applicationPeriodCommitteeId: participationOf.ofOtherPeriod },
        select: { text: true },
    })).map(application => application.text)

    test('before the start is neither made nor changed, not even by an update without a text, but is deleted', async () => {
        await movePeriod(1, 2)
        await expect(apply(participationOf.ofOtherPeriod)).rejects.toMatchObject(notStarted)
        expect(await textsInPeriod()).toEqual([])

        await movePeriod(-1, 2)
        await apply(participationOf.ofOtherPeriod)
        await movePeriod(1, 2)
        await expect(update({ text })).rejects.toMatchObject(notStarted)
        await expect(update({})).rejects.toMatchObject(notStarted)
        expect(await textsInPeriod()).toEqual(['Jeg vil være med'])

        await destroy()
        expect(await textsInPeriod()).toEqual([])
    })

    test('after the end is not made, given a text or deleted, but may be ordered or updated without a text', async () => {
        await movePeriod(-2, -1)
        await expect(apply(participationOf.ofOtherPeriod)).rejects.toMatchObject(over)
        expect(await textsInPeriod()).toEqual([])

        await movePeriod(-2, 1)
        await apply(participationOf.ofOtherPeriod)
        await update({ text })
        const { id } = await movePeriod(-2, -1)
        await expect(update({ text: 'For sent' })).rejects.toMatchObject(over)
        await expect(destroy()).rejects.toMatchObject(over)
        expect(await textsInPeriod()).toEqual([text])

        await update({})
        await applicationOperations.prioritize({
            params: { userId: user.id, periodId: id },
            data: { committeeParticipationIds: [participationOf.ofOtherPeriod] },
            session: sessionOf(['APPLICATION_USE']),
        })
        expect(await textsInPeriod()).toEqual([text])
    })

    test.each([
        { when: 'before the start', startsInDays: 1, endsInDays: 2, refusal: notStarted },
        { when: 'after the end', startsInDays: -2, endsInDays: -1, refusal: over },
    ])('$when is refused without waiting for another request of the user', async ({ startsInDays, endsInDays, refusal }) => {
        await movePeriod(startsInDays, endsInDays)

        // Did it wait, the transaction it waits for would run out of time and be refused.
        await prisma.$transaction(async tx => {
            await holdPrioritiesOfUser(tx)
            await expect(apply(participationOf.ofOtherPeriod)).rejects.toMatchObject(refusal)
        })
    })
})
