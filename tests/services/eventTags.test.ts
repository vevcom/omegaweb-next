import { Session } from '@/auth/session/Session'
import { eventTagOperations } from '@/services/events/tags/operations'
import { activeMembersOf, testSession } from 'tests/utils'
import { prisma } from '@/prisma-pn-client-instance'
import { eventOperations } from '@/services/events/operations'
import { beforeAll, describe, expect, test } from '@jest/globals'
import type { EventTag } from '@/prisma-generated-pn-types'

const admin = testSession({ memberships: [], permissions: ['EVENT_ADMIN'], user: null })

const blue = { red: 0, green: 0, blue: 255 }

describe('the event tags', () => {
    test('are read in the same order after one of them is updated', async () => {
        const first = await eventTagOperations.create({
            data: { name: 'Først', description: '', color: blue },
            session: admin,
        })
        await eventTagOperations.create({ data: { name: 'Andre', description: '', color: blue }, session: admin })
        const before = (await eventTagOperations.readAll({ session: Session.empty() })).map(tag => tag.id)

        await eventTagOperations.update({ params: { id: first.id }, data: { description: 'Endret' }, session: admin })

        expect((await eventTagOperations.readAll({ session: Session.empty() })).map(tag => tag.id)).toEqual(before)
    })

    test('are refused a name of spaces, made or updated', async () => {
        const refusedAtName = {
            errorCode: 'BAD DATA',
            parseError: { error: { issues: [{ path: ['name'], message: 'Navn må ha minst 3 tegn' }] } },
        }
        await expect(eventTagOperations.create({
            data: { name: '   ', description: '', color: blue },
            session: admin,
        })).rejects.toMatchObject(refusedAtName)

        const tag = await eventTagOperations.create({
            data: { name: 'Tredje', description: '', color: blue },
            session: admin,
        })
        await expect(eventTagOperations.update({ params: { id: tag.id }, data: { name: '   ' }, session: admin }))
            .rejects.toMatchObject(refusedAtName)
        expect(await eventTagOperations.read({ params: { id: tag.id }, session: Session.empty() }))
            .toMatchObject({ name: 'Tredje' })
    })
})

describe('the special tag of the release before', () => {
    let special: EventTag
    let shown: EventTag

    beforeAll(async () => {
        const color = { colorR: 255, colorG: 0, colorB: 0 }
        special = await prisma.eventTag.create({
            data: { name: 'BedPres', description: 'Bedriftspresentasjon', special: 'COMPANY_PRESENTATION', ...color },
        })
        shown = await prisma.eventTag.create({ data: { name: 'Fest', description: '', ...color } })
    })

    async function createTaggedEvent(name: string, eventEnd: Date) {
        const { id: groupId } = await prisma.group.findFirstOrThrow()
        return await eventOperations.create.internalCall({
            params: {},
            data: {
                kind: 'COMPANY_PRESENTATION',
                name,
                eventStart: new Date(eventEnd.getTime() - 1000),
                eventEnd,
                tagIds: [special.id, shown.id],
                visibilityAdminRequirements: [{ conditions: [activeMembersOf(groupId)] }],
            },
        })
    }

    const tagIdsOf = async (eventId: number) => (await prisma.eventTagEvent.findMany({
        where: { eventId },
        orderBy: { tagId: 'asc' },
    })).map(({ tagId }) => tagId)

    test('is not among the tags, and is not there to be read, changed or deleted', async () => {
        const params = { id: special.id }
        const notFound = { errorCode: 'NOT FOUND' }

        const all = await eventTagOperations.readAll({ session: Session.empty() })
        expect(all.map(tag => tag.name)).toContain('Fest')
        expect(all.map(tag => tag.name)).not.toContain('BedPres')
        await expect(eventTagOperations.read({ params, session: Session.empty() })).rejects.toMatchObject(notFound)
        await expect(eventTagOperations.update({ params, data: { name: 'Kurs' }, session: admin }))
            .rejects.toMatchObject(notFound)
        await expect(eventTagOperations.destroy({ params, session: admin })).rejects.toMatchObject(notFound)
        expect(await prisma.eventTag.findUniqueOrThrow({ where: params })).toEqual(special)
    })

    test('keeps its name, which no other tag is given', async () => {
        const taken = { errorCode: 'DUPLICATE' }
        await expect(eventTagOperations.create({
            data: { name: 'BedPres', description: '', color: blue },
            session: admin,
        })).rejects.toMatchObject(taken)
        await expect(eventTagOperations.update({ params: { id: shown.id }, data: { name: 'BedPres' }, session: admin }))
            .rejects.toMatchObject(taken)
    })

    test('is not shown on an event, and finds none', async () => {
        const HOUR = 60 * 60 * 1000
        const coming = await createTaggedEvent('Kommende med tagg', new Date(Date.now() + HOUR))
        await createTaggedEvent('Tidligere med tagg', new Date(Date.now() - HOUR))
        const current = (tags: string[] | null) => eventOperations.readManyCurrent.internalCall({
            params: { tags, kinds: ['COMPANY_PRESENTATION'], name: 'med tagg' },
        })
        const archived = (tags: string[] | null) => eventOperations.readManyArchivedPage.internalCall({
            params: {
                paging: {
                    page: { page: 0, pageSize: 12, cursor: null },
                    details: { tags, kinds: ['COMPANY_PRESENTATION'], name: 'med tagg' },
                },
            },
        })

        expect((await eventOperations.read.internalCall({ params: { id: coming.id } })).tags).toEqual([shown])
        expect((await current(null)).map(event => event.tags)).toEqual([[shown]])
        expect((await archived(null)).map(event => event.tags)).toEqual([[shown]])
        expect(await current(['BedPres'])).toEqual([])
        expect(await archived(['BedPres'])).toEqual([])
        expect(await current(['Fest', 'BedPres'])).toHaveLength(1)
    })

    test('stays on an event whose tags are saved', async () => {
        const { id } = await createTaggedEvent('Lagres med tagg', new Date(Date.now() + 1000))
        await eventOperations.saveSetup.internalCall({ params: { id }, data: { tagIds: [] } })
        expect(await tagIdsOf(id)).toEqual([special.id])
    })
})
