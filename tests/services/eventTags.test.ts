import { Session } from '@/auth/session/Session'
import { eventTagOperations } from '@/services/events/tags/operations'
import { testSession } from 'tests/utils'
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
})
