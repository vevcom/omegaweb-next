import { Session } from '@/auth/session/Session'
import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { careersTeamOperations } from '@/services/careers/team/operations'
import { careersTeamPersonOperations } from '@/services/careers/team/persons/operations'
import { frontpageOperations } from '@/services/frontpage/operations'
import { userOperations } from '@/services/users/operations'
import { withServiceContext } from '@/services/serviceOperation'
import { expectNotFound } from 'tests/expectNotFound'
import { testSession } from 'tests/utils'
import { beforeAll, describe, expect, test } from '@jest/globals'
import type { AnySession } from '@/auth/session/Session'

const teamEditor = Session.fromJsObject({ user: null, permissions: ['JOBAD_ADMIN'], memberships: [] })

// Minimal valid PNG (1x1 red pixel)
const pngBuffer = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
    0xde, 0x00, 0x00, 0x00, 0x0c, 0x49, 0x44, 0x41, 0x54, 0x08, 0x99, 0x63, 0xf8, 0xcf, 0xc0, 0x00,
    0x00, 0x03, 0x01, 0x01, 0x00, 0x9c, 0xe3, 0xbf, 0x59, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e,
    0x44, 0xae, 0x42, 0x60, 0x82
])

let departmentId: number

async function createPerson(name: string, inDepartmentId = departmentId) {
    return await careersTeamPersonOperations.create({
        params: { departmentId: inDepartmentId },
        data: { name, title: 'Bedrift', email: '' },
        session: teamEditor,
    })
}

async function uploadPortrait(personId: number) {
    return await careersTeamPersonOperations.updateImage({
        params: { personId },
        data: { imageFile: new File([pngBuffer], 'portrett.png', { type: 'image/png' }) },
        session: teamEditor,
    })
}

async function readPersonNames() {
    const departments = await careersTeamOperations.readDepartments({ session: Session.empty() })
    return departments.find(department => department.id === departmentId)?.persons.map(person => person.name)
}

beforeAll(async () => {
    const department = await careersTeamOperations.createDepartment({
        data: { name: 'Bedrift' },
        session: teamEditor,
    })
    departmentId = department.id
})

describe('careers team', () => {
    test('anyone can read the team, but not change it', async () => {
        await expect(careersTeamOperations.readDepartments({ session: Session.empty() })).resolves.toBeDefined()
        await expect(careersTeamOperations.createDepartment({
            data: { name: 'PR' },
            session: Session.empty(),
        })).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
    })

    test('a person starts without a portrait, and an empty email is stored as none', async () => {
        const person = await createPerson('Kari')
        expect(person.email).toBeNull()
        expect(person.image).toBeNull()
    })

    test('a portrait goes in the person images collection, and a new one replaces it', async () => {
        const person = await createPerson('Lise')

        const first = await uploadPortrait(person.id)
        const collection = await prisma.imageCollection.findUniqueOrThrow({ where: { id: first.collectionId } })
        expect(collection.special).toBe('CAREERTEAMIMAGES')

        const second = await uploadPortrait(person.id)
        const updated = await prisma.careerTeamPerson.findUniqueOrThrow({ where: { id: person.id } })
        expect(updated.imageId).toBe(second.id)
        expect(await prisma.image.count({ where: { id: first.id } })).toBe(0)
    })

    test('persons are listed in order and can be moved', async () => {
        const first = await createPerson('Ola')
        await createPerson('Per')
        expect(await readPersonNames()).toEqual(['Kari', 'Lise', 'Ola', 'Per'])

        const move = (direction: 'UP' | 'DOWN') => careersTeamPersonOperations.move({
            params: { personId: first.id },
            data: { direction },
            session: teamEditor,
        })
        await move('DOWN')
        expect(await readPersonNames()).toEqual(['Kari', 'Lise', 'Per', 'Ola'])
        await move('UP')
        expect(await readPersonNames()).toEqual(['Kari', 'Lise', 'Ola', 'Per'])
    })

    test('deleting a department removes its persons, their portraits and its paragraph', async () => {
        const department = await prisma.careerTeamDepartment.findUniqueOrThrow({
            where: { id: departmentId },
            include: { persons: true },
        })
        const imageIds = department.persons.flatMap(person => (person.imageId === null ? [] : [person.imageId]))
        expect(imageIds).toHaveLength(1)

        await careersTeamOperations.destroyDepartment({ params: { departmentId }, session: teamEditor })

        expect(await prisma.careerTeamPerson.count({ where: { departmentId } })).toBe(0)
        expect(await prisma.image.count({ where: { id: { in: imageIds } } })).toBe(0)
        expect(await prisma.cmsParagraph.count({ where: { id: department.paragraphId } })).toBe(0)
    })
})

describe('departments beside each other', () => {
    const createDepartment = (name: string) => careersTeamOperations.createDepartment({
        data: { name },
        session: teamEditor,
    })
    const readDepartment = async (id: number) => {
        const departments = await careersTeamOperations.readDepartments({ session: Session.empty() })
        return departments.find(department => department.id === id)
    }

    test('are listed in order and can be moved one step, but not past the last', async () => {
        const ids = [
            (await createDepartment('Økonomi')).id,
            (await createDepartment('Web')).id,
            (await createDepartment('Drift')).id,
        ]
        const [first, second, last] = ids
        const move = (id: number, direction: 'UP' | 'DOWN') => careersTeamOperations.moveDepartment({
            params: { departmentId: id },
            data: { direction },
            session: teamEditor,
        })
        const readIds = async () => (await careersTeamOperations.readDepartments({ session: Session.empty() }))
            .map(({ id }) => id)
            .filter(id => ids.includes(id))

        await move(first, 'DOWN')
        expect(await readIds()).toEqual([second, first, last])
        await move(last, 'UP')
        expect(await readIds()).toEqual([second, last, first])
        await expect(move(first, 'DOWN')).rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
    })

    test('keep their persons when a person of the other is moved, or the other is deleted', async () => {
        const [kept, other] = [await createDepartment('Foto'), await createDepartment('Film')]
        const [ada, siv] = [await createPerson('Ada', kept.id), await createPerson('Siv', other.id)]
        const portrait = await uploadPortrait(ada.id)
        await uploadPortrait(siv.id)

        // Siv was made after Ada, but is the first of their own department.
        await expect(careersTeamPersonOperations.move({
            params: { personId: siv.id },
            data: { direction: 'UP' },
            session: teamEditor,
        })).rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
        await careersTeamOperations.destroyDepartment({ params: { departmentId: other.id }, session: teamEditor })

        expect(await readDepartment(kept.id)).toMatchObject({
            paragraph: { id: kept.paragraphId },
            persons: [{ id: ada.id, image: { id: portrait.id, processedFiles: null } }],
        })
    })

    test('lose one person and that portrait alone when a person is deleted', async () => {
        const { id } = await createDepartment('Lyd')
        const [ada, siv] = [await createPerson('Ada', id), await createPerson('Siv', id)]
        const [portraitOfAda, portraitOfSiv] = [await uploadPortrait(ada.id), await uploadPortrait(siv.id)]

        await careersTeamPersonOperations.destroy({ params: { personId: ada.id }, session: teamEditor })

        expect((await readDepartment(id))?.persons).toMatchObject([{ id: siv.id, image: { id: portraitOfSiv.id } }])
        expect(await prisma.image.count({ where: { id: portraitOfAda.id } })).toBe(0)
    })
})

test('a portrait that cannot be replaced is kept, and so are the person and the department it is of', async () => {
    const department = await careersTeamOperations.createDepartment({ data: { name: 'Vaktmestere' }, session: teamEditor })
    const person = await createPerson('Bo', department.id)
    // An image of another collection, which the collection of the portraits refuses to delete.
    const { id: imageId } = await prisma.image.findFirstOrThrow({
        where: { collection: { special: { not: 'CAREERTEAMIMAGES' } }, careerTeamPerson: null },
    })
    await prisma.careerTeamPerson.update({ where: { id: person.id }, data: { imageId } })
    const imagesBefore = await prisma.image.count()

    await expect(uploadPortrait(person.id)).rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
    await expect(careersTeamPersonOperations.destroy({ params: { personId: person.id }, session: teamEditor }))
        .rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
    await expect(careersTeamOperations.destroyDepartment({ params: { departmentId: department.id }, session: teamEditor }))
        .rejects.toThrow(new Smorekopp('BAD PARAMETERS'))

    expect(await prisma.image.count()).toBe(imagesBefore)
    await expect(prisma.careerTeamPerson.findUniqueOrThrow({ where: { id: person.id } }))
        .resolves.toMatchObject({ imageId, departmentId: department.id })
})

test('a department or a person that does not exist is not found', async () => {
    const ofDepartment = { params: { departmentId: -1 }, session: teamEditor }
    const ofPerson = { params: { personId: -1 }, session: teamEditor }
    await expectNotFound(
        () => careersTeamOperations.updateDepartment({ ...ofDepartment, data: { name: 'Borte' } }),
        () => careersTeamOperations.moveDepartment({ ...ofDepartment, data: { direction: 'UP' } }),
        () => careersTeamOperations.destroyDepartment(ofDepartment),
        () => careersTeamPersonOperations.update({ ...ofPerson, data: { name: 'Borte' } }),
        () => careersTeamPersonOperations.move({ ...ofPerson, data: { direction: 'UP' } }),
        () => uploadPortrait(-1),
    )
})

describe('the authorizers of the careers team, from its contract', () => {
    const committeeAdmin = Session.fromJsObject({ user: null, permissions: ['COMMITTEE_ADMIN'], memberships: [] })
    let signedIn: AnySession
    let department: { id: number, paragraphId: number }

    beforeAll(async () => {
        const user = await userOperations.create.internalCall({
            data: {
                email: 'careersteam@omega.ntnu.no',
                firstname: 'Test',
                lastname: 'Testesen',
                username: 'careersteam',
                emailVerified: new Date().toISOString(),
            },
        })
        signedIn = testSession({ user, permissions: ['JOBAD_USE'] })
        department = await careersTeamOperations.createDepartment({ data: { name: 'Arrangement' }, session: teamEditor })
    })

    test('a job ad admin and a committee admin change a department and its paragraph', async () => {
        await careersTeamOperations.updateDepartment({
            params: { departmentId: department.id },
            data: { name: 'Arrangementer' },
            session: committeeAdmin,
        })

        await expect(careersTeamOperations.updateDepartmentParagraph({
            params: { paragraphId: department.paragraphId },
            data: { markdown: 'Vi lager *bedpres*' },
            session: teamEditor,
        })).resolves.toMatchObject({ contentMd: 'Vi lager *bedpres*' })
        await expect(careersTeamOperations.updateDepartmentParagraph({
            params: { paragraphId: department.paragraphId },
            data: { markdown: 'Vi lager bedpres' },
            session: committeeAdmin,
        })).resolves.toMatchObject({ contentMd: 'Vi lager bedpres' })
    })

    test('a user with neither permission changes nothing, and a visitor is asked to sign in', async () => {
        const params = { departmentId: department.id }
        const paragraphBefore = await prisma.cmsParagraph.findUniqueOrThrow({ where: { id: department.paragraphId } })
        for (const [session, errorCode] of [[signedIn, 'UNAUTHORIZED'], [Session.empty(), 'UNAUTHENTICATED']] as const) {
            await expect(careersTeamOperations.createDepartment({ data: { name: 'PR' }, session }))
                .rejects.toMatchObject({ errorCode })
            await expect(careersTeamOperations.updateDepartment({ params, data: { name: 'PR' }, session }))
                .rejects.toMatchObject({ errorCode })
            await expect(careersTeamOperations.moveDepartment({ params, data: { direction: 'UP' }, session }))
                .rejects.toMatchObject({ errorCode })
            await expect(careersTeamOperations.destroyDepartment({ params, session }))
                .rejects.toMatchObject({ errorCode })
            await expect(careersTeamOperations.updateDepartmentParagraph({
                params: { paragraphId: department.paragraphId },
                data: { markdown: 'Nei' },
                session,
            })).rejects.toMatchObject({ errorCode })
        }
        await expect(prisma.cmsParagraph.findUniqueOrThrow({ where: { id: department.paragraphId } }))
            .resolves.toMatchObject({ contentMd: paragraphBefore.contentMd })
    })

    test('a paragraph of another owner is refused by the ownership check, whoever asks', async () => {
        const frontpageParagraph = await frontpageOperations.cmsParagraphs.internal.read.internalCall({
            params: { special: 'FRONTPAGE_3' },
        })

        await expect(careersTeamOperations.updateDepartmentParagraph({
            params: { paragraphId: frontpageParagraph.id },
            data: { markdown: 'Ikke vårt' },
            session: teamEditor,
        })).rejects.toMatchObject({ errorCode: 'DISSALLOWED' })
        await expect(prisma.cmsParagraph.findUniqueOrThrow({ where: { id: frontpageParagraph.id } }))
            .resolves.toMatchObject({ contentMd: frontpageParagraph.contentMd })
    })

    test('a department is destroyed in a transaction of its own, so not inside another', async () => {
        await expect(prisma.$transaction(tx => withServiceContext({ prisma: tx }, 'NONE', () =>
            careersTeamOperations.destroyDepartment({ params: { departmentId: department.id }, session: teamEditor })
        ))).rejects.toMatchObject({ errorCode: 'SERVER ERROR' })
        expect(await prisma.careerTeamDepartment.count({ where: { id: department.id } })).toBe(1)
    })
})
