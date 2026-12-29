import { Session } from '@/auth/session/Session'
import { eventTagOperations } from '@/services/events/tags/operations'
import { eventOperations } from '@/services/events/operations'
import { testSession } from 'tests/utils'
import { expectNotFound } from 'tests/expectNotFound'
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

    test('are not found when there is none to read, update or delete', async () => {
        const none = { params: { id: 0 } }
        await expectNotFound(
            () => eventTagOperations.read.internalCall(none),
            () => eventTagOperations.update.internalCall({ ...none, data: { name: 'Ingen' } }),
            () => eventTagOperations.update.internalCall({ ...none, data: {} }),
            () => eventTagOperations.destroy.internalCall(none),
        )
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

        await eventOperations.saveSetup.internalCall({ params: { id }, data: { tagIds: [] } })
        expect(await readTags()).toEqual([])
        expect(await findTagged('Kurs')).toEqual([])
    })
})
