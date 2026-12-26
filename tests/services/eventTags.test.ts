import { Session } from '@/auth/session/Session'
import { eventTagOperations } from '@/services/events/tags/operations'
import { eventOperations } from '@/services/events/operations'
import { activeMembersOf, testSession } from 'tests/utils'
import { prisma } from '@/prisma-pn-client-instance'
import { describe, expect, test } from '@jest/globals'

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

    test('are deleted only when no event has them, and the refusal names those that start last', async () => {
        const { id: groupId } = await prisma.group.findFirstOrThrow()
        const tag = await eventTagOperations.create({
            data: { name: 'I bruk', description: '', color: blue },
            session: admin,
        })
        const tagEvent = async (name: string, day: number) => (await eventOperations.create.internalCall({
            params: {},
            data: {
                kind: 'ORDINARY',
                name,
                eventStart: new Date(Date.UTC(2026, 0, day, 16)),
                eventEnd: new Date(Date.UTC(2026, 0, day, 18)),
                tagIds: [tag.id],
                visibilityAdminRequirements: [{ conditions: [activeMembersOf(groupId)] }],
            },
        })).id
        const destroyTag = () => eventTagOperations.destroy({ params: { id: tag.id }, session: admin })
        const refusedWith = (message: string) => ({ errorCode: 'UNPERMITTED CASCADE', errors: [{ message }] })

        const eventIds = [await tagEvent('Quizkveld', 2)]
        await expect(destroyTag()).rejects.toMatchObject(refusedWith(
            'Taggen brukes av arrangementet «Quizkveld». Ta den bort derfra før du sletter den.'
        ))

        eventIds.push(await tagEvent('Hyttetur', 5))
        await expect(destroyTag()).rejects.toMatchObject(refusedWith(
            'Taggen brukes av 2 arrangementer: «Hyttetur» og «Quizkveld». Ta den bort fra dem før du sletter den.'
        ))

        eventIds.push(await tagEvent('Vorspiel', 1), await tagEvent('Julebord', 4))
        await expect(destroyTag()).rejects.toMatchObject(refusedWith(
            'Taggen brukes av 4 arrangementer: «Hyttetur», «Julebord», «Quizkveld» og 1 til. '
            + 'Ta den bort fra dem før du sletter den.'
        ))

        for (const id of eventIds) {
            await eventOperations.saveSetup.internalCall({ params: { id }, data: { tagIds: [] } })
        }
        await destroyTag()
        expect(await prisma.eventTag.findUnique({ where: { id: tag.id } })).toBeNull()
    })

    test('are shown on an event, find it, and are taken off as it is saved without them', async () => {
        const createTag = (name: string) => eventTagOperations.create({
            data: { name, description: '', color: blue },
            session: admin,
        })
        const party = await createTag('Fest')
        const course = await createTag('Kurs')
        const { id } = await eventOperations.create.internalCall({
            params: {},
            data: {
                kind: 'ORDINARY',
                name: 'Med tagger',
                tagIds: [party.id, course.id],
                visibilityAdminRequirements: [{ conditions: [] }],
            },
        })
        const byId = <Tag extends { id: number }>(tags: Tag[]) => [...tags].sort((a, b) => a.id - b.id)
        const readTags = async () => byId((await eventOperations.read.internalCall({ params: { id } })).tags)
        const findTagged = async (tag: string) => (await eventOperations.readManyCurrent.internalCall({
            params: { tags: [tag], kinds: ['ORDINARY'] },
        })).map(event => byId(event.tags))

        expect(await readTags()).toEqual(byId([party, course]))
        expect(await findTagged('Fest')).toEqual([byId([party, course])])

        await eventOperations.saveSetup.internalCall({ params: { id }, data: { tagIds: [course.id] } })
        expect(await readTags()).toEqual([course])
        expect(await findTagged('Fest')).toEqual([])
        expect(await findTagged('Kurs')).toEqual([[course]])
    })
})
