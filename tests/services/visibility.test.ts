import { checkDoubleLevelVisibility, checkVisibility } from '@/auth/visibility/checkVisibility'
import { passesVisibilityWhere } from '@/auth/visibility/passesVisibilityWhere'
import { visibilityFilter } from '@/auth/visibility/visibilityFilter'
import { passedBy } from '@/auth/visibility/passedBy'
import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { visibilityOperations } from '@/services/visibility/operations'
import { implementDoubleLevelVisibilityOperations } from '@/services/visibility/implement'
import { doubleLevelVisibilityContract } from '@/services/visibility/contract'
import { isPrismaClient } from '@/services/serviceOperation'
import { testSession } from 'tests/utils'
import { expectNotFound } from 'tests/expectNotFound'
import { beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { z } from 'zod'
import type { MembershipFiltered } from '@/services/groups/types'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { visibilityIncluder } from '@/services/visibility/implement'
import type { DoubleLevelVisibilityMatrix, VisibilityCondition, VisibilityMatrix } from '@/services/visibility/types'

/**
 * A standalone implementation of the double level visibility contract. It deliberately owns no
 * domain model of its own - its implementationParams are just the two visibility ids - so that
 * everything `implementDoubleLevelVisibilityOperations` provides (the matrix read, both level
 * updates and the ownership check) is exercised without dragging in image collections or any other
 * owning service.
 */
const implementedDoubleLevelVisibility = implementDoubleLevelVisibilityOperations(
    doubleLevelVisibilityContract.implement({
        implementationParams: z.object({ regularId: z.number(), adminId: z.number() }),
        authorizers: {
            readDoubleLevelMatrix: Require.levelOfDoubleVisibility({ level: 'REGULAR' }),
            updateRegularLevel: Require.levelOfDoubleVisibility({ level: 'ADMIN' }),
            updateAdminLevel: Require.levelOfDoubleVisibility({ level: 'ADMIN' }),
        },
    }),
    { readDoubleLevel: readPair },
)

let currentOrder: number
const clientsReadWith: PrismaPossibleTransaction<false>[] = []
let groupOne: number
let groupTwo: number

/** A session that is an active member of the given groups, holding no permissions at all. */
function sessionInGroups(...groupIds: number[]) {
    const memberships: MembershipFiltered[] = groupIds.map(groupId => ({
        groupId,
        order: currentOrder,
        active: true,
        admin: false,
    }))
    return testSession({ user: null, permissions: [], memberships })
}

function condition(
    groupId: number,
    { order = null, onlyActive = false, onlyAdmins = false }: Partial<Omit<VisibilityCondition, 'groupId'>> = {},
): VisibilityCondition {
    return { groupId, order, onlyActive, onlyAdmins }
}

function activeIn(groupId: number): VisibilityMatrix {
    return { requirements: [{ conditions: [condition(groupId, { onlyActive: true })] }] }
}

/** The eight forms a condition on the group can take, at `order` where it names one. */
function everyForm(groupId: number, order: number): VisibilityCondition[] {
    return [null, order].flatMap(orderOrAny => [false, true].flatMap(onlyActive => [false, true].map(
        onlyAdmins => condition(groupId, { order: orderOrAny, onlyActive, onlyAdmins })
    )))
}

async function createManualGroup(shortName: string) {
    const group = await prisma.group.create({
        data: {
            groupType: 'MANUAL_GROUP',
            order: currentOrder,
            manualGroup: { create: { name: shortName, shortName } },
        },
    })
    return group.id
}

/** Reads a stored visibility back as the plain matrix shape, for asserting on what was written. */
async function readStoredMatrix(visibilityId: number): Promise<VisibilityMatrix> {
    const visibility = await prisma.visibility.findUniqueOrThrow({
        where: { id: visibilityId },
        include: { requirements: { include: { conditions: true } } },
    })
    return {
        requirements: visibility.requirements.map(requirement => ({
            conditions: requirement.conditions.map(({ groupId, order, onlyActive, onlyAdmins }) => ({
                groupId, order, onlyActive, onlyAdmins,
            })),
        })),
    }
}

async function createVisibilityPair() {
    const [regular, admin] = await Promise.all([
        visibilityOperations.create.internalCall({}),
        visibilityOperations.create.internalCall({}),
    ])
    return { regularId: regular.id, adminId: admin.id }
}

/** The group ids named by every condition of a matrix - enough to satisfy it in these tests. */
function groupIdsOf(visibility: VisibilityMatrix): number[] {
    return visibility.requirements.flatMap(
        requirement => requirement.conditions.map(({ groupId }) => groupId)
    )
}

/**
 * Arranges a pair into the levels a test needs. The admin level is written first, since once it is
 * set only a session passing it may write the regular level. When only a regular level is asked
 * for, the admin level is set to the same matrix.
 */
async function arrangeLevels(
    pair: { regularId: number, adminId: number },
    { regularLevel, adminLevel }: { regularLevel?: VisibilityMatrix, adminLevel?: VisibilityMatrix },
) {
    const admin = adminLevel ?? regularLevel

    if (admin) {
        await implementedDoubleLevelVisibility.updateAdminLevel({
            implementationParams: pair,
            params: { visibilityId: pair.adminId },
            data: admin,
            session: Session.empty(),
        })
    }
    if (regularLevel) {
        await implementedDoubleLevelVisibility.updateRegularLevel({
            implementationParams: pair,
            params: { visibilityId: pair.regularId },
            data: regularLevel,
            session: admin ? sessionInGroups(...groupIdsOf(admin)) : Session.empty(),
        })
    }
}

beforeAll(async () => {
    const order = await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })
    currentOrder = order.order

    groupOne = await createManualGroup('visibility-test-group-one')
    groupTwo = await createManualGroup('visibility-test-group-two')
})

describe('checkVisibility', () => {
    const membershipInGroup = (groupId: number, active: boolean, order: number): MembershipFiltered => ({
        groupId, active, order, admin: false,
    })

    test('an empty matrix is visible to everyone', () => {
        expect(checkVisibility([], { requirements: [] })).toBe(true)
    })

    test('a requirement with no conditions can never be satisfied', () => {
        expect(checkVisibility(
            [membershipInGroup(1, true, 106)],
            { requirements: [{ conditions: [] }] },
        )).toBe(false)
    })

    test('conditions within one requirement are ORed', () => {
        const visibility: VisibilityMatrix = {
            requirements: [{
                conditions: [condition(1, { onlyActive: true }), condition(2, { onlyActive: true })],
            }],
        }

        expect(checkVisibility([membershipInGroup(2, true, 106)], visibility)).toBe(true)
        expect(checkVisibility([membershipInGroup(3, true, 106)], visibility)).toBe(false)
    })

    test('requirements are ANDed', () => {
        const visibility: VisibilityMatrix = {
            requirements: [
                { conditions: [condition(1, { onlyActive: true })] },
                { conditions: [condition(2, { onlyActive: true })] },
            ],
        }

        expect(checkVisibility(
            [membershipInGroup(1, true, 106), membershipInGroup(2, true, 106)],
            visibility,
        )).toBe(true)
        expect(checkVisibility([membershipInGroup(1, true, 106)], visibility)).toBe(false)
    })
})

describe('the eight forms of a condition, by checkVisibility and by both database filters', () => {
    /**
     * Who passes each form of a condition on one group, where the group's own order is `now` and
     * `earlier` the order before it. One is in another group, one was an admin before the group
     * migrated and is a plain member now, so each of their memberships must be judged on its own,
     * and one has no memberships at all.
     */
    const people = {
        activeAdminNow: [{ order: 'now', active: true, admin: true }],
        activeMemberNow: [{ order: 'now', active: true, admin: false }],
        formerAdmin: [{ order: 'earlier', active: false, admin: true }],
        formerMember: [{ order: 'earlier', active: false, admin: false }],
        activeMemberEarlier: [{ order: 'earlier', active: true, admin: false }],
        activeAdminEarlier: [{ order: 'earlier', active: true, admin: true }],
        inAnotherGroup: [{ order: 'now', active: true, admin: true }],
        adminBeforeMigrating: [
            { order: 'earlier', active: false, admin: true },
            { order: 'now', active: true, admin: false },
        ],
        noMemberships: [],
    } as const
    type Person = keyof typeof people
    type Form = Partial<Omit<VisibilityCondition, 'groupId' | 'order'>> & { earlier?: true }
    const forms: { name: string, form: Form, whoPasses: Person[] }[] = [
        { name: 'any order', form: {}, whoPasses: [
            'activeAdminNow', 'activeMemberNow', 'formerAdmin', 'formerMember', 'activeMemberEarlier', 'activeAdminEarlier',
            'adminBeforeMigrating',
        ] },
        { name: 'any order, only active', form: { onlyActive: true }, whoPasses: [
            'activeAdminNow', 'activeMemberNow', 'activeMemberEarlier', 'activeAdminEarlier', 'adminBeforeMigrating',
        ] },
        { name: 'any order, only admins', form: { onlyAdmins: true }, whoPasses: [
            'activeAdminNow', 'formerAdmin', 'activeAdminEarlier', 'adminBeforeMigrating',
        ] },
        { name: 'any order, only active admins', form: { onlyActive: true, onlyAdmins: true }, whoPasses: [
            'activeAdminNow', 'activeAdminEarlier',
        ] },
        { name: 'earlier order', form: { earlier: true }, whoPasses: [
            'formerAdmin', 'formerMember', 'activeMemberEarlier', 'activeAdminEarlier', 'adminBeforeMigrating',
        ] },
        { name: 'earlier order, only active', form: { earlier: true, onlyActive: true }, whoPasses: [
            'activeMemberEarlier', 'activeAdminEarlier',
        ] },
        { name: 'earlier order, only admins', form: { earlier: true, onlyAdmins: true }, whoPasses: [
            'formerAdmin', 'activeAdminEarlier', 'adminBeforeMigrating',
        ] },
        {
            name: 'earlier order, only active admins',
            form: { earlier: true, onlyActive: true, onlyAdmins: true },
            whoPasses: ['activeAdminEarlier'],
        },
    ]

    let groupId: number
    const membershipsOf = {} as Record<Person, MembershipFiltered[]>
    const userIdOf = {} as Record<Person, number>
    const visibilityOf: Record<string, { matrix: VisibilityMatrix, id: number }> = {}

    beforeAll(async () => {
        groupId = await createManualGroup('visibility-test-eight-forms')
        const otherGroupId = await createManualGroup('visibility-test-eight-forms-other')
        const ofPerson = (person: Person) => people[person].map(({ order, active, admin }) => ({
            groupId: person === 'inAnotherGroup' ? otherGroupId : groupId,
            order: order === 'now' ? currentOrder : currentOrder - 1,
            active,
            admin,
        }))
        for (const person of Object.keys(people) as Person[]) {
            const memberships = ofPerson(person)
            const user = await prisma.user.create({
                data: {
                    username: `visibility-eight-forms-${person}`,
                    email: `visibility-eight-forms-${person}@stud.ntnu.no`,
                    bioParagraph: { create: {} },
                    ledgerAccount: { create: { type: 'USER' } },
                    memberships: { create: memberships },
                },
            })
            userIdOf[person] = user.id
            membershipsOf[person] = memberships
        }
        for (const { name, form: { earlier, ...form } } of forms) {
            const order = earlier ? currentOrder - 1 : null
            const matrix = { requirements: [{ conditions: [condition(groupId, { ...form, order })] }] }
            const { id } = await visibilityOperations.createWithRequirements.internalCall({ data: matrix })
            visibilityOf[name] = { matrix, id }
        }
    })

    test.each(forms)('$name', async ({ name, whoPasses }) => {
        const { matrix, id } = visibilityOf[name]
        const everyone = Object.keys(people) as Person[]

        expect(everyone.filter(person => checkVisibility(membershipsOf[person], matrix))).toEqual(whoPasses)

        const passingUsers = await prisma.user.findMany({
            where: { AND: [passesVisibilityWhere(matrix), { id: { in: Object.values(userIdOf) } }] },
            select: { id: true },
        })
        expect(everyone.filter(person => passingUsers.some(user => user.id === userIdOf[person]))).toEqual(whoPasses)

        const passed = await Promise.all(everyone.map(person => prisma.visibility.findMany({
            where: { AND: [visibilityFilter(membershipsOf[person]), { id }] },
        })))
        expect(everyone.filter((person, personIndex) => passed[personIndex].length > 0)).toEqual(whoPasses)

        const passedOnPrisma8 = await Promise.all(everyone.map(person => prisma8Of(prisma).orm.public.Visibility
            .where({ id })
            .where(passedBy(membershipsOf[person]))
            .all()))
        expect(everyone.filter((person, personIndex) => passedOnPrisma8[personIndex].length > 0)).toEqual(whoPasses)
    })
})

describe('checkDoubleLevelVisibility', () => {
    /** Group 1 sees, group 2 administrates, and neither is a member of the other. */
    const disjointLevels: DoubleLevelVisibilityMatrix = { regularLevel: activeIn(1), adminLevel: activeIn(2) }
    const memberOf = (groupId: number): MembershipFiltered[] => [{ groupId, active: true, order: 106, admin: false }]

    test('the regular level passes on the regular level', () => {
        expect(checkDoubleLevelVisibility(memberOf(1), disjointLevels, 'REGULAR')).toBe(true)
    })

    test('passing the admin level passes the regular level, whatever the regular level says', () => {
        expect(checkDoubleLevelVisibility(memberOf(2), disjointLevels, 'REGULAR')).toBe(true)
    })

    test('the regular level does not pass the admin level', () => {
        expect(checkDoubleLevelVisibility(memberOf(1), disjointLevels, 'ADMIN')).toBe(false)
        expect(checkDoubleLevelVisibility(memberOf(2), disjointLevels, 'ADMIN')).toBe(true)
    })

    test('a member of neither passes neither', () => {
        expect(checkDoubleLevelVisibility(memberOf(3), disjointLevels, 'REGULAR')).toBe(false)
        expect(checkDoubleLevelVisibility(memberOf(3), disjointLevels, 'ADMIN')).toBe(false)
    })

    test('Require.levelOfDoubleVisibility follows the same rule', () => {
        const regular = Require.levelOfDoubleVisibility({ level: 'REGULAR' }).data({ visibility: disjointLevels })
        const admin = Require.levelOfDoubleVisibility({ level: 'ADMIN' }).data({ visibility: disjointLevels })

        expect(regular.auth(sessionInGroups(2)).authorized).toBe(true)
        expect(admin.auth(sessionInGroups(1)).authorized).toBe(false)
    })
})

describe('visibility operations', () => {
    test('a created visibility starts out with no requirements', async () => {
        const visibility = await visibilityOperations.create.internalCall({})

        expect(await readStoredMatrix(visibility.id)).toEqual({ requirements: [] })
    })

    test('a group is kept in every form a list gives it, and a form given twice is kept once', async () => {
        const visibility = await visibilityOperations.create.internalCall({})
        const forms = everyForm(groupOne, currentOrder - 1)

        await visibilityOperations.update.internalCall({
            params: { visibilityId: visibility.id },
            data: { requirements: [{ conditions: [...forms, ...forms] }] },
        })

        const stored = await readStoredMatrix(visibility.id)
        expect(stored.requirements[0].conditions).toHaveLength(forms.length)
        expect(stored.requirements[0].conditions).toEqual(expect.arrayContaining(forms))
    })

    test('the database refuses two conditions of a requirement that say the same, also of any order', async () => {
        const visibility = await visibilityOperations.create.internalCall({})
        const createTwice = (twice: VisibilityCondition) => prisma.visibilityRequirement.create({
            data: { visibilityId: visibility.id, conditions: { create: [twice, twice] } },
        })

        await expect(createTwice(condition(groupOne, { onlyActive: true }))).rejects.toThrow()
        await expect(createTwice(condition(groupOne, { order: currentOrder }))).rejects.toThrow()
    })

    test('update replaces the previous requirements instead of adding to them', async () => {
        const visibility = await visibilityOperations.create.internalCall({})

        await visibilityOperations.update.internalCall({
            params: { visibilityId: visibility.id },
            data: activeIn(groupOne),
        })
        await visibilityOperations.update.internalCall({
            params: { visibilityId: visibility.id },
            data: activeIn(groupTwo),
        })

        expect(await readStoredMatrix(visibility.id)).toEqual(activeIn(groupTwo))
    })

    test('update to an empty matrix removes every requirement', async () => {
        const visibility = await visibilityOperations.create.internalCall({})

        await visibilityOperations.update.internalCall({
            params: { visibilityId: visibility.id },
            data: activeIn(groupOne),
        })
        await visibilityOperations.update.internalCall({
            params: { visibilityId: visibility.id },
            data: { requirements: [] },
        })

        expect(await readStoredMatrix(visibility.id)).toEqual({ requirements: [] })
        expect(await prisma.visibilityRequirement.count({ where: { visibilityId: visibility.id } })).toBe(0)
    })

    test('destroy removes the visibility and cascades to its requirements', async () => {
        const visibility = await visibilityOperations.create.internalCall({})
        await visibilityOperations.update.internalCall({
            params: { visibilityId: visibility.id },
            data: activeIn(groupOne),
        })

        await visibilityOperations.destroy.internalCall({ params: { visibilityId: visibility.id } })

        expect(await prisma.visibility.findUnique({ where: { id: visibility.id } })).toBeNull()
        expect(await prisma.visibilityRequirement.count({ where: { visibilityId: visibility.id } })).toBe(0)
    })

    test('a requirement with no conditions is kept, since it lets no one in', async () => {
        const requirements = [{ conditions: [] }, ...activeIn(groupOne).requirements]
        const created = await visibilityOperations.createWithRequirements.internalCall({ data: { requirements } })
        const updated = await visibilityOperations.create.internalCall({})
        await visibilityOperations.update.internalCall({ params: { visibilityId: updated.id }, data: { requirements } })

        expect(await readStoredMatrix(created.id)).toEqual({ requirements })
        expect(await readStoredMatrix(updated.id)).toEqual({ requirements })
    })

    test('a visibility that is gone is not found', async () => {
        const { id: visibilityId } = await visibilityOperations.create.internalCall({})
        await visibilityOperations.destroy.internalCall({ params: { visibilityId } })

        await expectNotFound(
            () => visibilityOperations.update.internalCall({ params: { visibilityId }, data: activeIn(groupOne) }),
            () => visibilityOperations.destroy.internalCall({ params: { visibilityId } }),
        )
    })
})

describe('double level visibility implementation', () => {
    let pair: { regularId: number, adminId: number }

    beforeEach(async () => {
        pair = await createVisibilityPair()
    })

    describe('reading the matrix', () => {
        test('both levels are read back as matrices', async () => {
            await implementedDoubleLevelVisibility.updateAdminLevel({
                implementationParams: pair,
                params: { visibilityId: pair.adminId },
                data: activeIn(groupOne),
                session: Session.empty(),
            })

            const matrix = await implementedDoubleLevelVisibility.readDoubleLevelMatrix({
                implementationParams: pair,
                session: sessionInGroups(groupOne),
            })

            expect(matrix.regularLevel).toEqual({ requirements: [] })
            expect(matrix.adminLevel).toEqual(activeIn(groupOne))
        })

        test('reading requires the regular level', async () => {
            await arrangeLevels(pair, { regularLevel: activeIn(groupOne) })

            await expect(implementedDoubleLevelVisibility.readDoubleLevelMatrix({
                implementationParams: pair,
                session: sessionInGroups(groupTwo),
            })).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))

            await expect(implementedDoubleLevelVisibility.readDoubleLevelMatrix({
                implementationParams: pair,
                session: sessionInGroups(groupOne),
            })).resolves.toBeDefined()
        })

        test('the admin level reads too, without being named by the regular level', async () => {
            await arrangeLevels(pair, { regularLevel: activeIn(groupOne), adminLevel: activeIn(groupTwo) })

            await expect(implementedDoubleLevelVisibility.readDoubleLevelMatrix({
                implementationParams: pair,
                session: sessionInGroups(groupTwo),
            })).resolves.toBeDefined()
        })
    })

    describe('authorization of updates', () => {
        test('an empty admin level lets anyone administrate', async () => {
            await implementedDoubleLevelVisibility.updateAdminLevel({
                implementationParams: pair,
                params: { visibilityId: pair.adminId },
                data: activeIn(groupOne),
                session: Session.empty(),
            })

            expect(await readStoredMatrix(pair.adminId)).toEqual(activeIn(groupOne))
        })

        test('once set, only sessions satisfying the admin level may update either level', async () => {
            await implementedDoubleLevelVisibility.updateAdminLevel({
                implementationParams: pair,
                params: { visibilityId: pair.adminId },
                data: activeIn(groupOne),
                session: Session.empty(),
            })

            await expect(implementedDoubleLevelVisibility.updateRegularLevel({
                implementationParams: pair,
                params: { visibilityId: pair.regularId },
                data: { requirements: [] },
                session: sessionInGroups(groupTwo),
            })).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))

            await expect(implementedDoubleLevelVisibility.updateAdminLevel({
                implementationParams: pair,
                params: { visibilityId: pair.adminId },
                data: activeIn(groupTwo),
                session: sessionInGroups(groupTwo),
            })).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))

            // The rejected updates must not have written anything.
            expect(await readStoredMatrix(pair.adminId)).toEqual(activeIn(groupOne))
        })

        test('a session satisfying the admin level may update the admin level', async () => {
            await implementedDoubleLevelVisibility.updateAdminLevel({
                implementationParams: pair,
                params: { visibilityId: pair.adminId },
                data: activeIn(groupOne),
                session: Session.empty(),
            })

            await implementedDoubleLevelVisibility.updateAdminLevel({
                implementationParams: pair,
                params: { visibilityId: pair.adminId },
                data: activeIn(groupTwo),
                session: sessionInGroups(groupOne),
            })

            expect(await readStoredMatrix(pair.adminId)).toEqual(activeIn(groupTwo))
        })
    })

    describe('ownership check', () => {
        test('updateRegularLevel refuses a visibility id that is not the regular level', async () => {
            await expect(implementedDoubleLevelVisibility.updateRegularLevel({
                implementationParams: pair,
                params: { visibilityId: pair.adminId },
                data: activeIn(groupOne),
                session: Session.empty(),
            })).rejects.toThrow(new Smorekopp('DISSALLOWED'))
        })

        test('updateAdminLevel refuses a visibility id that is not the admin level', async () => {
            await expect(implementedDoubleLevelVisibility.updateAdminLevel({
                implementationParams: pair,
                params: { visibilityId: pair.regularId },
                data: activeIn(groupOne),
                session: Session.empty(),
            })).rejects.toThrow(new Smorekopp('DISSALLOWED'))
        })

        test('a visibility belonging to another pair is refused', async () => {
            const otherPair = await createVisibilityPair()

            await expect(implementedDoubleLevelVisibility.updateRegularLevel({
                implementationParams: pair,
                params: { visibilityId: otherPair.regularId },
                data: activeIn(groupOne),
                session: Session.empty(),
            })).rejects.toThrow(new Smorekopp('DISSALLOWED'))
        })
    })

    test('the admin level is never emptied, so someone may always administrate', async () => {
        await expect(implementedDoubleLevelVisibility.updateAdminLevel({
            implementationParams: pair,
            params: { visibilityId: pair.adminId },
            data: { requirements: [] },
            session: Session.empty(),
        })).rejects.toThrow(new Smorekopp('BAD DATA'))
    })

    test('the admin level never holds a requirement with no group, which no one could pass', async () => {
        await arrangeLevels(pair, { adminLevel: activeIn(groupOne) })

        await expect(implementedDoubleLevelVisibility.updateAdminLevel({
            implementationParams: pair,
            params: { visibilityId: pair.adminId },
            data: { requirements: [...activeIn(groupTwo).requirements, { conditions: [] }] },
            session: sessionInGroups(groupOne),
        })).rejects.toMatchObject({
            errorCode: 'BAD DATA',
            parseError: { error: { issues: [{
                path: ['requirements', 1, 'conditions'],
                message: 'Du må velge hvem som kan administrere',
            }] } },
        })

        expect(await readStoredMatrix(pair.adminId)).toEqual(activeIn(groupOne))
    })

    describe('the levels are set independently of each other', () => {
        test('the regular level may be narrowed while the admin level is still empty', async () => {
            await implementedDoubleLevelVisibility.updateRegularLevel({
                implementationParams: pair,
                params: { visibilityId: pair.regularId },
                data: activeIn(groupOne),
                session: Session.empty(),
            })

            expect(await readStoredMatrix(pair.regularId)).toEqual(activeIn(groupOne))
        })

        test('narrowing the regular level away from the admin level keeps the administrators reading', async () => {
            await arrangeLevels(pair, { adminLevel: activeIn(groupOne) })

            await implementedDoubleLevelVisibility.updateRegularLevel({
                implementationParams: pair,
                params: { visibilityId: pair.regularId },
                data: activeIn(groupTwo),
                session: sessionInGroups(groupOne),
            })

            expect(await readStoredMatrix(pair.regularId)).toEqual(activeIn(groupTwo))
            await expect(implementedDoubleLevelVisibility.readDoubleLevelMatrix({
                implementationParams: pair,
                session: sessionInGroups(groupOne),
            })).resolves.toBeDefined()
        })

        test('the admin level may name a group the regular level does not', async () => {
            await arrangeLevels(pair, { regularLevel: activeIn(groupOne), adminLevel: activeIn(groupOne) })

            await implementedDoubleLevelVisibility.updateAdminLevel({
                implementationParams: pair,
                params: { visibilityId: pair.adminId },
                data: activeIn(groupTwo),
                session: sessionInGroups(groupOne),
            })

            expect(await readStoredMatrix(pair.adminId)).toEqual(activeIn(groupTwo))
            await expect(implementedDoubleLevelVisibility.readDoubleLevelMatrix({
                implementationParams: pair,
                session: sessionInGroups(groupTwo),
            })).resolves.toBeDefined()
        })

        test('widening the regular level is always allowed', async () => {
            await implementedDoubleLevelVisibility.updateAdminLevel({
                implementationParams: pair,
                params: { visibilityId: pair.adminId },
                data: activeIn(groupOne),
                session: Session.empty(),
            })
            await implementedDoubleLevelVisibility.updateRegularLevel({
                implementationParams: pair,
                params: { visibilityId: pair.regularId },
                data: activeIn(groupOne),
                session: sessionInGroups(groupOne),
            })

            await implementedDoubleLevelVisibility.updateRegularLevel({
                implementationParams: pair,
                params: { visibilityId: pair.regularId },
                data: { requirements: [] },
                session: sessionInGroups(groupOne),
            })

            expect(await readStoredMatrix(pair.regularId)).toEqual({ requirements: [] })
        })
    })
})

describe('the double level visibility implemented from the sub-contract', () => {
    test.each(['updateRegularLevel', 'updateAdminLevel'] as const)(
        '%s reads for its authorizer and its ownership check in the transaction it writes in',
        async level => {
            const pair = await createVisibilityPair()
            const write = jest.spyOn(visibilityOperations.update, 'internalCall')
            clientsReadWith.length = 0

            await implementedDoubleLevelVisibility[level]({
                implementationParams: pair,
                params: { visibilityId: level === 'updateRegularLevel' ? pair.regularId : pair.adminId },
                data: activeIn(groupOne),
                session: Session.empty(),
            })
            const writtenWith = write.mock.calls[0][0].prisma
            write.mockRestore()

            expect(clientsReadWith).toHaveLength(2)
            expect(clientsReadWith.some(isPrismaClient)).toBe(false)
            expect(new Set([...clientsReadWith, writtenWith]).size).toBe(1)
        },
    )
})

async function readPair({ prisma: client, implementationParams, include }: {
    prisma: PrismaPossibleTransaction<false>,
    implementationParams: { regularId: number, adminId: number },
    include: typeof visibilityIncluder,
}) {
    clientsReadWith.push(client)
    const [visibilityRegular, visibilityAdmin] = await Promise.all([
        client.visibility.findUniqueOrThrow({ where: { id: implementationParams.regularId }, include }),
        client.visibility.findUniqueOrThrow({ where: { id: implementationParams.adminId }, include }),
    ])
    return { visibilityRegular, visibilityAdmin }
}
