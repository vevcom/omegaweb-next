import { activeMembersOf, testSession } from 'tests/utils'
import { queriesWaitForALock, settled, whileLocked } from 'tests/eventLock'
import { prisma } from '@/prisma-pn-client-instance'
import { eventOperations } from '@/services/events/operations'
import { userOperations } from '@/services/users/operations'
import { beforeAll, describe, expect, test } from '@jest/globals'
import type { AnySession } from '@/auth/session/Session'
import type { EventKind } from '@/prisma-generated-pn-types'
import type { VisibilityRequirement } from '@/services/visibility/types'

const HOUR = 60 * 60 * 1000

const secondLinkRefused = 'Bedriftspresentasjonen har allerede et speedintervju.'

const refusedWith = (errorCode: string, message?: string) => ({
    errorCode,
    ...(message ? { errors: [expect.objectContaining({ message })] } : {}),
})

let order: number
/** Administrates the speed interviews and the presentations alike. */
let both: { requirements: VisibilityRequirement[], session: AnySession }
/** Administrates the speed interviews alone. */
let interviewsOnly: { requirements: VisibilityRequirement[], session: AnySession }
let visitor: AnySession

async function administrators(shortName: string) {
    const group = await prisma.group.create({
        data: { groupType: 'MANUAL_GROUP', order, manualGroup: { create: { name: shortName, shortName } } },
    })
    const user = await userOperations.create.internalCall({
        data: {
            email: `${shortName}@omega.ntnu.no`,
            firstname: 'Test',
            lastname: 'Testesen',
            username: shortName,
            emailVerified: new Date().toISOString(),
        },
    })
    return {
        requirements: [{ conditions: [activeMembersOf(group.id)] }],
        session: testSession({ user, memberships: [{ groupId: group.id, order, active: true, admin: false }] }),
    }
}

beforeAll(async () => {
    order = (await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })).order
    both = await administrators('link-both')
    interviewsOnly = await administrators('link-interviews')
    visitor = testSession({})
})

async function createEvent(
    kind: EventKind,
    name: string,
    { requirements = both.requirements, published = false, eventEnd = new Date(Date.now() + 50 * HOUR) } = {},
) {
    const event = await eventOperations.create.internalCall({
        params: {},
        data: {
            kind,
            name,
            location: 'Realfagbygget',
            eventStart: new Date(eventEnd.getTime() - 2 * HOUR),
            eventEnd,
            takesRegistration: false,
            visibilityAdminRequirements: requirements,
        },
    })
    if (published) await prisma.event.update({ where: { id: event.id }, data: { published: true } })
    return event.id
}

const link = (id: number, linkedEventId: number | null, session = both.session) => eventOperations.saveSetup({
    params: { id },
    data: { linkedEventId },
    session,
})

const linkedOf = async (id: number) => (
    await prisma.event.findUniqueOrThrow({ where: { id }, select: { linkedEventId: true } })
).linkedEventId

describe('the link of a speed interview to a company presentation', () => {
    test('is set and cleared through the setup of the speed interview', async () => {
        const presentation = await createEvent('COMPANY_PRESENTATION', 'Presentasjon som kobles')
        const interview = await createEvent('SPEED_INTERVIEW', 'Intervju som kobles')

        await link(interview, presentation)
        expect(await linkedOf(interview)).toBe(presentation)

        // The form sends nothing of the field while it is left as it was, which keeps the link.
        await eventOperations.saveSetup({
            params: { id: interview },
            data: { name: 'Intervju med nytt navn', linkedEventId: undefined },
            session: both.session,
        })
        expect(await linkedOf(interview)).toBe(presentation)

        await link(interview, null)
        expect(await linkedOf(interview)).toBeNull()
    })

    test('is not set with the name', async () => {
        const presentation = await createEvent('COMPANY_PRESENTATION', 'Presentasjon utenom oppsettet')
        const interview = await createEvent('SPEED_INTERVIEW', 'Intervju utenom oppsettet')

        const named = { name: 'Intervju med nytt navn utenom', linkedEventId: presentation }
        await eventOperations.updateName({
            params: { id: interview },
            data: named,
            session: both.session,
        })
        expect(await linkedOf(interview)).toBeNull()
    })

    test('is not given back by the writes, to an administrator who may not see the presentation', async () => {
        const presentation = await createEvent('COMPANY_PRESENTATION', 'Presentasjon som ikke vises')
        const interview = await createEvent('SPEED_INTERVIEW', 'Intervju som skrives')
        await link(interview, presentation)

        const written = [
            await link(interview, presentation),
            await eventOperations.updateName.internalCall({
                params: { id: interview },
                data: { name: 'Intervju skrevet' },
            }),
            await eventOperations.setPublished.internalCall({
                params: { id: interview },
                data: { published: false },
            }),
            await eventOperations.connectToLedgerAccount.internalCall({
                params: { id: interview },
                data: {
                    ledgerAccountId: (await prisma.ledgerAccount.create({
                        data: {
                            type: 'GROUP',
                            name: 'Konto for intervjuet som skrives',
                            groups: { create: { groupId: both.requirements[0].conditions[0].groupId } },
                        },
                    })).id,
                },
            }),
        ]
        const stored = Object.keys(await prisma.event.findUniqueOrThrow({ where: { id: interview } }))
        const storedButLink = stored.filter(field => field !== 'linkedEventId' && field !== 'requiresLinkedEventSeat')
        for (const event of written) expect(Object.keys(event).toSorted()).toEqual(storedButLink.toSorted())
    })

    test('lets a presentation take one speed interview and no second', async () => {
        const presentation = await createEvent('COMPANY_PRESENTATION', 'Presentasjon med ett intervju')
        const first = await createEvent('SPEED_INTERVIEW', 'Første intervju')
        const second = await createEvent('SPEED_INTERVIEW', 'Andre intervju')

        await link(first, presentation)
        await expect(link(second, presentation))
            .rejects.toMatchObject(refusedWith('DUPLICATE', secondLinkRefused))
        expect(await linkedOf(first)).toBe(presentation)
        expect(await linkedOf(second)).toBeNull()

        await link(first, null)
        await link(second, presentation)
        expect(await linkedOf(second)).toBe(presentation)
    })

    test('of two speed interviews linking one presentation at once, links one and refuses the other', async () => {
        const [first, second] = await Promise.all([
            createEvent('SPEED_INTERVIEW', 'Samtidig, første'),
            createEvent('SPEED_INTERVIEW', 'Samtidig, andre'),
        ])
        for (let round = 0; round < 20; round++) {
            const presentation = await createEvent('COMPANY_PRESENTATION', `Samtidig presentasjon ${round}`)
            const links = await Promise.allSettled([link(first, presentation), link(second, presentation)])

            expect(links.filter(result => result.status === 'fulfilled')).toHaveLength(1)
            expect(links.flatMap((result): unknown[] => (result.status === 'rejected' ? [result.reason] : [])))
                .toEqual([expect.objectContaining(refusedWith('DUPLICATE', secondLinkRefused))])
            expect(await prisma.event.count({ where: { linkedEventId: presentation } })).toBe(1)
        }
    })

    test('finds no presentation when it is deleted while the link waits', async () => {
        const presentation = await createEvent('COMPANY_PRESENTATION', 'Presentasjon som rekker å slettes')
        const interview = await createEvent('SPEED_INTERVIEW', 'Intervju som kobles for sent')

        const [deleted, linked] = await whileLocked(presentation, async () => {
            const deletion = settled(eventOperations.destroy.internalCall({ params: { id: presentation } }))
            await queriesWaitForALock(1)
            const linking = settled(link(interview, presentation))
            await queriesWaitForALock(2)
            return [deletion, linking]
        }).then(waiting => Promise.all(waiting))

        expect(deleted).toMatchObject({ ok: true })
        expect(linked).toMatchObject({ ok: false, error: refusedWith('NOT FOUND') })
        expect(await linkedOf(interview)).toBeNull()
    })

    test.each([
        ['an ordinary event', 'ORDINARY', 'COMPANY_PRESENTATION'],
        ['a presentation', 'COMPANY_PRESENTATION', 'COMPANY_PRESENTATION'],
        ['a speed interview to another speed interview', 'SPEED_INTERVIEW', 'SPEED_INTERVIEW'],
        ['a speed interview to an ordinary event', 'SPEED_INTERVIEW', 'ORDINARY'],
    ] as const)('is refused from %s', async (name, from, to) => {
        const linked = await createEvent(to, `Kobles til fra ${name}`)
        const event = await createEvent(from, `Kobles fra ${name}`)

        await expect(link(event, linked)).rejects.toMatchObject(
            refusedWith('BAD PARAMETERS', 'Bare et speedintervju kobles til en bedriftspresentasjon.')
        )
        expect(await linkedOf(event)).toBeNull()
    })

    test('takes administrating the presentation to set or keep, and nothing more to clear', async () => {
        const presentation = await createEvent('COMPANY_PRESENTATION', 'Presentasjon andre administrerer')
        const conditions = [...both.requirements[0].conditions, ...interviewsOnly.requirements[0].conditions]
        const shared = await createEvent('SPEED_INTERVIEW', 'Intervju begge administrerer', {
            requirements: [{ conditions }],
        })

        await expect(link(shared, presentation, interviewsOnly.session))
            .rejects.toMatchObject(refusedWith('UNAUTHORIZED'))
        expect(await linkedOf(shared)).toBeNull()

        await link(shared, presentation, both.session)
        // Sending the id kept asks the same, so which one is linked cannot be found by trying ids.
        await expect(link(shared, presentation, interviewsOnly.session))
            .rejects.toMatchObject(refusedWith('UNAUTHORIZED'))
        expect(await linkedOf(shared)).toBe(presentation)
        await link(shared, null, interviewsOnly.session)
        expect(await linkedOf(shared)).toBeNull()
    })

    test('is gone when the presentation is deleted, and the presentation is free when the speed interview is', async () => {
        const presentation = await createEvent('COMPANY_PRESENTATION', 'Presentasjon som slettes')
        const interview = await createEvent('SPEED_INTERVIEW', 'Intervju som blir stående')
        await link(interview, presentation)

        await eventOperations.destroy.internalCall({ params: { id: presentation } })
        expect(await linkedOf(interview)).toBeNull()

        const kept = await createEvent('COMPANY_PRESENTATION', 'Presentasjon som blir stående')
        const gone = await createEvent('SPEED_INTERVIEW', 'Intervju som slettes')
        await link(gone, kept)
        await eventOperations.destroy.internalCall({ params: { id: gone } })
        await link(interview, kept)
        expect(await linkedOf(interview)).toBe(kept)
    })
})

describe('the page of a linked event', () => {
    const read = (id: number, session: AnySession) => eventOperations.read({ params: { id }, session })
    const readLinked = (id: number, session: AnySession) => eventOperations.readLinked({ params: { id }, session })

    test('shows the other event to those who may see it, and nothing of it to anyone else', async () => {
        const draft = await createEvent('COMPANY_PRESENTATION', 'Presentasjon i utkast')
        const interview = await createEvent('SPEED_INTERVIEW', 'Publisert intervju', { published: true })
        await prisma.event.update({ where: { id: interview }, data: { canBeViewedBy: 'ALL' } })
        await link(interview, draft)

        expect(await readLinked(interview, visitor)).toMatchObject({ linkedEvent: null, linkedFrom: null })
        const seenByVisitor = await read(interview, visitor)
        expect(JSON.stringify(seenByVisitor)).not.toContain('Presentasjon i utkast')
        expect(seenByVisitor).not.toHaveProperty('linkedEventId')

        expect((await readLinked(interview, both.session)).linkedEvent)
            .toMatchObject({ id: draft, kind: 'COMPANY_PRESENTATION', name: 'Presentasjon i utkast' })
        expect((await readLinked(draft, both.session)).linkedFrom)
            .toMatchObject({ id: interview, kind: 'SPEED_INTERVIEW', name: 'Publisert intervju' })

        await prisma.event.update({ where: { id: draft }, data: { published: true, canBeViewedBy: 'ALL' } })
        expect((await readLinked(interview, visitor)).linkedEvent?.id).toBe(draft)
    })

    test('of a presentation shows nothing of a draft speed interview', async () => {
        const presentation = await createEvent('COMPANY_PRESENTATION', 'Publisert presentasjon', { published: true })
        await prisma.event.update({ where: { id: presentation }, data: { canBeViewedBy: 'ALL' } })
        const draft = await createEvent('SPEED_INTERVIEW', 'Intervju i utkast')
        await link(draft, presentation)

        expect(await readLinked(presentation, visitor)).toMatchObject({ linkedEvent: null, linkedFrom: null })
        expect(JSON.stringify(await read(presentation, visitor))).not.toContain('Intervju i utkast')
    })
})

describe('the other event of a draft', () => {
    test('is not read by those who may not see the draft', async () => {
        const presentation = await createEvent('COMPANY_PRESENTATION', 'Synlig presentasjon', { published: true })
        await prisma.event.update({ where: { id: presentation }, data: { canBeViewedBy: 'ALL' } })
        const draft = await createEvent('SPEED_INTERVIEW', 'Intervju ingen ser')
        await link(draft, presentation)

        await expect(eventOperations.readLinked({ params: { id: draft }, session: visitor }))
            .rejects.toMatchObject(refusedWith('UNAUTHENTICATED'))
    })
})

describe('the presentations offered to link to', () => {
    test('are those coming that the session administrates, with no other speed interview', async () => {
        const interview = await createEvent('SPEED_INTERVIEW', 'Intervju som velger')
        const free = await createEvent('COMPANY_PRESENTATION', 'Ledig presentasjon')
        const linkedHere = await createEvent('COMPANY_PRESENTATION', 'Presentasjon koblet hit')
        const taken = await createEvent('COMPANY_PRESENTATION', 'Opptatt presentasjon')
        const ended = await createEvent('COMPANY_PRESENTATION', 'Ferdig presentasjon', {
            eventEnd: new Date(Date.now() - HOUR),
        })
        const others = await createEvent('COMPANY_PRESENTATION', 'Andres presentasjon', {
            requirements: interviewsOnly.requirements,
            published: true,
        })
        await prisma.event.update({ where: { id: others }, data: { canBeViewedBy: 'ALL' } })
        const ordinary = await createEvent('ORDINARY', 'Vanlig arrangement')
        await link(interview, linkedHere)
        await link(await createEvent('SPEED_INTERVIEW', 'Intervju som har tatt'), taken)

        const offered = (await eventOperations.readLinkable({ params: { id: interview }, session: both.session }))
            .map(event => event.id)
        expect(offered).toEqual(expect.arrayContaining([free, linkedHere]))
        for (const notOffered of [taken, ended, others, ordinary]) expect(offered).not.toContain(notOffered)

        expect(await eventOperations.readLinkable({ params: { id: free }, session: both.session })).toEqual([])
    })
})
