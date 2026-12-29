import { createAdministrators } from 'tests/eventSetup'
import { testSession } from 'tests/utils'
import { eventViewer, eventsSeenBy } from '@/services/events/auth'
import { seenBy } from '@/services/events/seenBy'
import { eventOperations } from '@/services/events/operations'
import { prisma } from '@/prisma-pn-client-instance'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { Session } from '@/auth/session/Session'
import { userPrivateSelection } from '@/services/users/constants'
import { beforeAll, expect, test } from '@jest/globals'
import type { AnySession } from '@/auth/session/Session'
import type { UserFiltered } from '@/services/users/types'
import type { VisibilityRequirement } from '@/services/visibility/types'
import type { EventCanView, Permission } from '@/prisma-generated-pn-types'

const HOUR = 60 * 60 * 1000

const seen = {
    forAll: 'For alle',
    forMembers: 'For medlemmer',
    draft: 'Utkast',
    draftOfNoOne: 'Utkast uten administrator',
    publishedOfNoOne: 'Uten administrator, for medlemmer',
    forGroupAdmins: 'For gruppens administratorer, også tidligere',
}

let members: VisibilityRequirement[]
let administrators: VisibilityRequirement[]
let companyId: number
let creator: UserFiltered
let other: UserFiltered

beforeAll(async () => {
    members = await createAdministrators('seen-by-members')
    administrators = await createAdministrators('seen-by-admins')
    companyId = (await prisma.company.create({ data: { name: 'Sett AS', description: '' } })).id
    creator = await createUser('seen-by-creator')
    other = await createUser('seen-by-other')

    await createEvent(seen.forAll, {})
    await createEvent(seen.forMembers, { canBeViewedBy: 'CAN_REGISTER' })
    await createEvent(seen.draft, { published: false })
    await createEvent(seen.draftOfNoOne, { published: false, admins: [{ conditions: [] }] })
    await createEvent(seen.publishedOfNoOne, { canBeViewedBy: 'CAN_REGISTER', admins: [{ conditions: [] }] })
    await createEvent(seen.forGroupAdmins, {
        canBeViewedBy: 'CAN_REGISTER',
        mayRegister: members.map(({ conditions }) => ({
            conditions: conditions.map(condition => ({ ...condition, onlyActive: false, onlyAdmins: true })),
        })),
    })
})

test.each([
    ['a visitor sees what is for all', () => Session.empty(), [seen.forAll]],
    [
        'a member sees what they may register for, once published',
        () => sessionOf(other, members),
        [seen.forAll, seen.forMembers, seen.publishedOfNoOne],
    ],
    ['a member who is no longer active does not', () => sessionOf(other, members, { active: false }), [seen.forAll]],
    [
        'an admin of the group sees what is for its admins',
        () => sessionOf(other, members, { admin: true }),
        [seen.forAll, seen.forMembers, seen.publishedOfNoOne, seen.forGroupAdmins],
    ],
    [
        'one who is no longer active sees only what is for them too',
        () => sessionOf(other, members, { active: false, admin: true }),
        [seen.forAll, seen.forGroupAdmins],
    ],
    [
        'an administrator sees their drafts too',
        () => sessionOf(other, administrators),
        [seen.forAll, seen.forMembers, seen.draft, seen.forGroupAdmins],
    ],
    [
        'the creator sees a draft no one administrates',
        () => sessionOf(creator),
        [seen.forAll, seen.draftOfNoOne],
    ],
    ['another user does not', () => sessionOf(other), [seen.forAll]],
    ['a user of the company sees them all', () => sessionOfCompanyUser(companyId), Object.values(seen)],
    ['a user of another company does not', () => sessionOfCompanyUser(companyId + 1), [seen.forAll]],
])('%s', async (_, session: () => AnySession, names) => {
    const inOrder = { orderBy: { id: 'asc' }, select: { name: true } } as const
    const seenOnPrisma7 = await prisma.event.findMany({ where: { companyId, ...eventsSeenBy(session()) }, ...inOrder })
    const seenOnPrisma8 = await prisma8Of(prisma).orm.public.Event
        .select('name')
        .where({ companyId })
        .where(seenBy(eventViewer(session())))
        .orderBy(({ id }) => id.asc())
        .all()
    expect(seenOnPrisma7.map(event => event.name)).toEqual(names)
    expect(seenOnPrisma8.map(event => event.name)).toEqual(names)
    expect(await namesListedFor(session())).toEqual(names)
})

test('one with EVENT_ADMIN is listed them all, and no one else for want of a user', async () => {
    const holding = (permissions: Permission[]) => testSession({ permissions })
    expect(await namesListedFor(holding(['EVENT_ADMIN']))).toEqual(Object.values(seen))
    expect(await namesListedFor(holding(['EVENT_CREATE']))).toEqual([seen.forAll])
})

/** The names in the order the events were made, as the list gives them to the session. */
async function namesListedFor(session: AnySession) {
    const events = await eventOperations.readManyCurrent({
        params: { tags: null, kinds: ['COMPANY_PRESENTATION'], companyId },
        session,
    })
    return events.sort((first, second) => first.id - second.id).map(event => event.name)
}

function createUser(username: string) {
    return prisma.user.create({
        data: {
            username,
            email: `${username}@omega.ntnu.no`,
            firstname: 'Test',
            lastname: 'Testesen',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
        select: userPrivateSelection,
    })
}

async function createEvent(name: string, {
    published = true, canBeViewedBy = 'ALL', admins = administrators, mayRegister = members,
}: {
    published?: boolean,
    canBeViewedBy?: EventCanView,
    admins?: VisibilityRequirement[],
    mayRegister?: VisibilityRequirement[],
}) {
    const eventStart = new Date(Date.now() + HOUR)
    const event = await eventOperations.create.internalCall({
        params: {},
        data: {
            kind: 'COMPANY_PRESENTATION',
            name,
            location: 'Lophtet',
            eventStart,
            eventEnd: new Date(eventStart.getTime() + HOUR),
            canBeViewedBy,
            companyId,
            visibilityAdminRequirements: admins,
            takesRegistration: true,
            places: 10,
            quotaVisibilityRequirements: mayRegister,
        },
    })
    await prisma.event.update({ where: { id: event.id }, data: { published, createdById: creator.id } })
}

function sessionOf(
    user: UserFiltered,
    requirements: VisibilityRequirement[] = [],
    { active = true, admin = false }: { active?: boolean, admin?: boolean } = {},
) {
    return Session.fromJsObject({
        user,
        permissions: [],
        memberships: requirements.flatMap(({ conditions }) => conditions).map(({ groupId }) => ({
            groupId, order: 105, active, admin,
        })),
    })
}

function sessionOfCompanyUser(id: number) {
    return Session.fromJsObject({
        user: null,
        companyUser: {
            id: 1,
            email: 'kari@example.com',
            firstname: 'Kari',
            lastname: 'Nordmann',
            admin: false,
            company: { id, name: 'Sett AS' },
        },
        permissions: [],
        memberships: [],
    })
}
