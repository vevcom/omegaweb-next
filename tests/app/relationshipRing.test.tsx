import './siteRouter'
import './requestHeaders'
import { insertTestUser } from 'tests/users'
import { testSession } from 'tests/utils'
import { prisma } from '@/prisma-pn-client-instance'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { committeeOperations } from '@/services/groups/committees/operations'
import { interestGroupOperations } from '@/services/groups/interestGroups/operations'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { prerender } from 'react-dom/static'
import type { AnySession } from '@/auth/session/Session'
import type { UserFiltered } from '@/services/users/types'
import type { ReactNode } from 'react'

const mockRequest: { session: AnySession } = { session: testSession({}) }
const mockNothing = () => ({ __esModule: true, default: () => null })

// The session is the test's, and of the pages only the cards are rendered. The pages are imported after the mocks.
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(mockRequest.session) },
}))
jest.mock('../../src/app/_components/SiteLink/SiteLink', () => ({
    __esModule: true,
    default: ({ children }: { children: ReactNode }) => <a>{children}</a>,
}))
jest.mock('../../src/app/_components/User/ProfilePicture', () => ({
    __esModule: true,
    default: ({ ringColor }: { ringColor?: string }) => <i>{ringColor ?? 'none'}</i>,
}))
jest.mock('../../src/app/_components/Cms/CmsParagraph/CmsParagraph', () => mockNothing())
jest.mock('../../src/app/_components/SocialIcons/SocialIcons', () => mockNothing())
jest.mock('../../src/app/_components/Group/PensionGroup', () => mockNothing())
jest.mock('../../src/app/_components/Group/MigrateGroup', () => mockNothing())
jest.mock('../../src/app/_components/Group/WithGroups', () => mockNothing())
const loading = Promise.all([
    import('@/app/(omegaweb)/committees/[shortName]/page'),
    import('@/app/(omegaweb)/committees/[shortName]/members/page'),
    import('@/app/(omegaweb)/interest-groups/[id]/page'),
])

const statuses = ['SINGLE', 'TAKEN', 'ITS_COMPLICATED', 'NOT_SPECIFIED'] as const
const usesGroups = ['COMMITTEE_USE', 'INTEREST_GROUP_USE', 'OMEGA_ORDER_USE'] as const
const rings = ['green', 'none', 'red', 'yellow']

let reader: UserFiltered
let committee: { groupId: number, shortName: string }
let interestGroup: { groupId: number, id: number }

beforeAll(async () => {
    reader = await insertTestUser('ring-reader', { acceptedTerms: new Date() })
    committee = await committeeOperations.create.internalCall({ data: { name: 'Ringkomiteen', shortName: 'ringkom' } })
    interestGroup = await interestGroupOperations.create.internalCall({ data: { name: 'Ringene' } })
    const { order } = await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })
    for (const relationshipStatus of statuses) {
        const { id } = await insertTestUser(`ring-${relationshipStatus.toLowerCase()}`, { relationshipStatus })
        await prisma.membership.createMany({
            data: [committee, interestGroup].map(({ groupId }) => (
                { groupId, userId: id, order, active: true, admin: false }
            )),
        })
    }
})

describe('the cards of the members of a committee and an interest group', () => {
    test('have the ring of the relationship status for one who may read profiles', async () => {
        const session = testSession({ user: reader, permissions: [...usesGroups, 'USERS_USE'] })
        expect(await ringsOnPages(session)).toEqual([rings, rings, rings])
    })

    test('have no ring for one who only administrates the group', async () => {
        const session = testSession({
            user: reader,
            permissions: [...usesGroups],
            memberships: [committee, interestGroup].map(({ groupId }) => ({ groupId, order: 1, active: true, admin: true })),
        })
        const none = statuses.map(() => 'none')
        expect(await ringsOnPages(session)).toEqual([none, none, none])
    })
})

/** The rings on the page of the committee, that of its members and that of the interest group. */
async function ringsOnPages(session: AnySession) {
    mockRequest.session = session
    const [{ default: committeePage }, { default: membersPage }, { default: interestGroupPage }] = await loading
    const searchParams = Promise.resolve({})
    const ofCommittee = { params: Promise.resolve({ shortName: committee.shortName }), searchParams }
    return [
        await ringsOn(await committeePage(ofCommittee)),
        await ringsOn(await membersPage(ofCommittee)),
        await ringsOn(await interestGroupPage({ params: Promise.resolve({ id: `${interestGroup.id}` }), searchParams })),
    ]
}

async function ringsOn(page: ReactNode) {
    const { prelude } = await prerender(<PageTitleProvider>{page}</PageTitleProvider>)
    return (await new Response(prelude).text()).match(/(?<=<i>)\w+(?=<\/i>)/g)?.sort()
}
