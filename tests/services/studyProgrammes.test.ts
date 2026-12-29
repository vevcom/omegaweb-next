import { prisma } from '@/prisma-pn-client-instance'
import { studyProgrammeOperations } from '@/services/groups/studyProgrammes/operations'
import { userOperations } from '@/services/users/operations'
import { expectNotFound } from 'tests/expectNotFound'
import { expect, test } from '@jest/globals'

const named = (...codes: string[]) => codes.map(code => ({ code, name: `Studie ${code}` }))

const upsert = (...codes: string[]) => studyProgrammeOperations.upsertMany.internalCall({
    data: { studyProgrammes: named(...codes) },
})

test('the programmes that are missing are made, each with its group, and all asked for are given', async () => {
    const [known] = await upsert('KJENT')
    await studyProgrammeOperations.update.internalCall({ params: { id: known.id }, data: { name: 'Nytt navn' } })

    const programmes = await upsert('NY1', 'KJENT', 'NY2')

    expect(programmes.map(({ code, name }) => [code, name])).toEqual([
        ['KJENT', 'Nytt navn'], ['NY1', 'Studie NY1'], ['NY2', 'Studie NY2'],
    ])
    expect(await prisma.group.count({
        where: { id: { in: programmes.map(({ groupId }) => groupId) }, groupType: 'STUDY_PROGRAMME' },
    })).toBe(3)
})

test('what Feide has reported for a user is noted once, for that user alone', async () => {
    const [reporting, other] = await Promise.all(['feidestudent', 'annenstudent'].map(username => (
        userOperations.create.internalCall({
            data: { username, email: `${username}@example.com`, firstname: 'Test', lastname: 'Testesen' },
        })
    )))
    const [first, second] = await upsert('FEIDE1', 'FEIDE2')
    const note = (...studyProgrammeIds: number[]) => studyProgrammeOperations.recordFeideReturnedForUser.internalCall({
        params: { userId: reporting.id },
        data: { studyProgrammeIds },
    })
    const notedFor = async (userId: number) => (
        await studyProgrammeOperations.readFeideReturnedForUser.internalCall({ params: { userId } })
    ).map(({ id }) => id).sort()

    await note(first.id)
    await note(first.id, second.id)

    expect(await notedFor(reporting.id)).toEqual([first.id, second.id].sort())
    expect(await notedFor(other.id)).toEqual([])
})

test('a programme or a user that does not exist is not found', async () => {
    const params = { id: 0 }
    const [{ id: programmeId }] = await upsert('FINNES')
    const { id: userId } = await userOperations.create.internalCall({
        data: { username: 'utenfeide', email: 'utenfeide@example.com', firstname: 'Test', lastname: 'Testesen' },
    })
    const noteFor = (notedId: number, id: number) => studyProgrammeOperations.recordFeideReturnedForUser.internalCall({
        params: { userId: notedId },
        data: { studyProgrammeIds: [id] },
    })
    await expectNotFound(
        () => studyProgrammeOperations.read.internalCall({ params }),
        () => studyProgrammeOperations.update.internalCall({ params, data: { name: 'Ingen' } }),
        () => studyProgrammeOperations.destroy.internalCall({ params }),
        () => noteFor(0, programmeId),
        () => noteFor(userId, 0),
    )
})
