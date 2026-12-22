import { testSession } from 'tests/utils'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { GroupFrameProps } from '@/components/Group/GroupFrame'
import type { AnySession } from '@/auth/session/Session'
import type { ReactElement } from 'react'

// What renders the group is imported after the mocks, since an import at the top is run before them.
let mockSession: AnySession
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockSession }),
}))
jest.mock('../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: () => undefined, push: () => undefined }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
jest.mock('../../src/app/_components/PopUp/PopUp', () => ({ __esModule: true, default: () => null }))
const loading = Promise.all([
    import('@/components/Group/ManageGroupMembers'),
    import('@/components/Group/MigrateGroup'),
    import('@/components/Group/PensionGroup'),
    import('@/capabilities/groups/committees/clientCapabilities'),
])
let components: Awaited<typeof loading>

const groupAdmin = testSession({ memberships: [{ groupId: 1, order: 105, active: true, admin: true }] })
const committeeAdmin = testSession({ permissions: ['COMMITTEE_ADMIN'] })
const member = testSession({ memberships: [{ groupId: 1, order: 105, active: true, admin: false }] })

const frame: GroupFrameProps = { as: 'section', className: 'frame', heading: <h2>Gruppe</h2> }
const framed = /^<section class="frame"><h2>Gruppe<\/h2><div [^]*<\/div><\/section>$/

beforeAll(async () => {
    components = await loading
})

describe('a component of a group, in the frame its page gives it', () => {
    test('is shown to those its authorizer lets in', () => {
        expect(shownTo(committeeAdmin)).toEqual({ members: true, migration: true, migrated: true, pension: true })
        expect(shownTo(groupAdmin)).toEqual({ members: true, migration: true, migrated: true, pension: false })
    })

    test('is nothing at all to the others, also a group that needs no migration', () => {
        expect(shownTo(member)).toEqual({ members: false, migration: false, migrated: false, pension: false })
    })

    test('and the members of a page that gives none stand alone', () => {
        mockSession = groupAdmin
        expect(renderToStaticMarkup(members())).toMatch(/^<div class="@container/)
        mockSession = member
        expect(renderToStaticMarkup(members())).toBe('')
    })
})

function shownTo(session: AnySession) {
    mockSession = session
    const [, { default: MigrateGroup }, { default: PensionGroup }, { committeeClientCapabilities }] = components
    const migration = ClientCapabilities.bind(ClientCapabilities.under(committeeClientCapabilities, 'migration'), {
        authorizerData: { migrateGroup: { groupId: 1, pensioned: false } },
    })
    const migrationFrom = (groupOrder: number) => <MigrateGroup
        capability={ClientCapabilities.under(migration, 'migrateGroup')}
        frame={frame}
        groupId={1}
        groupOrder={groupOrder}
        currentOmegaOrder={106}
        candidates={[]}
    />
    return {
        members: isShown(members(frame)),
        migration: isShown(migrationFrom(105)),
        migrated: isShown(migrationFrom(106)),
        pension: isShown(<PensionGroup
            capability={ClientCapabilities.under(migration, 'pension')}
            frame={frame}
            groupId={1}
            groupName="Gruppe"
            pensioned={false}
            currentOmegaOrder={106}
        />),
    }
}

/** Whether the element renders whole in its frame, and not at all otherwise. */
function isShown(element: ReactElement) {
    const markup = renderToStaticMarkup(element)
    if (markup === '') return false
    expect(markup).toMatch(framed)
    return true
}

function members(inFrame?: GroupFrameProps) {
    const [{ ManageGroupMembers }, , , { committeeClientCapabilities }] = components
    const group = { groupId: 1, pensioned: false }
    return <ManageGroupMembers
        capabilities={ClientCapabilities.bind(ClientCapabilities.under(committeeClientCapabilities, 'members'), {
            authorizerData: {
                addMembers: group,
                removeMembers: group,
                setMemberAdmin: group,
                setMemberTitle: group,
                destroyMembership: group,
            },
        })}
        frame={inFrame}
        groupId={1}
        groupOrder={105}
        orders={[{ order: 105, members: [] }]}
    />
}
