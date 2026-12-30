import { testSession } from 'tests/utils'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { AnySession } from '@/auth/session/Session'

// The session is an admin of group 1 alone, so an authorizer bound with group 1 passes and one bound with group 2
// refuses. The router and the page the browser is on are read from providers a page has, so they are given by
// mocks, and the pop-ups that add members, which this does not hold, render nothing. What renders the members is
// imported after the mocks, since an import at the top is run before them.
const mockSession: AnySession = testSession({
    memberships: [{ groupId: 1, order: 105, active: true, admin: true }],
})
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
    import('@/capabilities/groups/committees/clientCapabilities'),
])
let ManageGroupMembers: Awaited<typeof loading>[0]['ManageGroupMembers']
let committeeClientCapabilities: Awaited<typeof loading>[1]['committeeClientCapabilities']

const allowed = { groupId: 1, pensioned: false }
const refused = { groupId: 2, pensioned: false }

beforeAll(async () => {
    const [members, capabilities] = await loading
    ManageGroupMembers = members.ManageGroupMembers
    committeeClientCapabilities = capabilities.committeeClientCapabilities
})

describe('the member management\'s columns', () => {
    test('stand, in the header and in each row, for the authorizers that pass and for no other', () => {
        const { header, rows } = membersRendered({
            setMemberTitle: allowed,
            setMemberAdmin: refused,
            removeMembers: allowed,
            destroyMembership: refused,
            reorderMembers: allowed,
        })

        expect(header).toEqual({ cells: 5, handle: true, titleForm: true, admin: false, out: true })
        expect(rows).toEqual([
            { cells: 5, grip: true, titleForm: true, adminButton: false, remove: true, destroy: false },
            { cells: 5, grip: true, titleForm: true, adminButton: false, remove: false, destroy: false },
        ])
    })

    test('the authorizers refused the other way stand the other columns, and none that takes a member out', () => {
        const { header, rows } = membersRendered({
            setMemberTitle: refused,
            setMemberAdmin: allowed,
            removeMembers: refused,
            destroyMembership: refused,
            reorderMembers: allowed,
        })

        expect(header).toEqual({ cells: 5, handle: true, titleForm: false, admin: true, out: false })
        expect(rows).toEqual([
            { cells: 5, grip: true, titleForm: false, adminButton: true, remove: false, destroy: false },
            { cells: 5, grip: true, titleForm: false, adminButton: true, remove: false, destroy: false },
        ])
    })

    test('are listed as plain rows, with no handle, to one the order\'s authorizer refuses', () => {
        const { header, rows } = membersRendered({
            setMemberTitle: allowed,
            setMemberAdmin: allowed,
            removeMembers: refused,
            destroyMembership: allowed,
            reorderMembers: refused,
        })

        expect(header).toEqual({ cells: 5, handle: false, titleForm: true, admin: true, out: true })
        expect(rows).toEqual([
            { cells: 5, grip: false, titleForm: true, adminButton: true, remove: false, destroy: true },
            { cells: 5, grip: false, titleForm: true, adminButton: true, remove: false, destroy: true },
        ])
    })
})

/**
 * The header's cells and each row's, and what is in them, as rendered for the session with each entry bound to
 * the group given, and that of adding to the allowed one, which shows the members at all. The first member is
 * active and the second inactive, so only the first can be removed.
 */
function membersRendered(groups: Record<
    'setMemberTitle' | 'setMemberAdmin' | 'removeMembers' | 'destroyMembership' | 'reorderMembers',
    typeof allowed
>) {
    const markup = renderToStaticMarkup(
        <ManageGroupMembers
            capabilities={ClientCapabilities.bind(ClientCapabilities.under(committeeClientCapabilities, 'members'), {
                authorizerData: {
                    addMembers: allowed,
                    removeMembers: groups.removeMembers,
                    setMemberAdmin: groups.setMemberAdmin,
                    setMemberTitle: groups.setMemberTitle,
                    destroyMembership: groups.destroyMembership,
                },
            })}
            reorder={ClientCapabilities.bind(ClientCapabilities.under(committeeClientCapabilities, 'reorderMembers'), {
                authorizerData: groups.reorderMembers,
            })}
            groupId={1}
            groupOrder={105}
            orders={[{
                order: 105,
                members: [
                    { userId: 11, name: 'Anne Aktiv', title: 'Leder', admin: true, active: true },
                    { userId: 12, name: 'Ivar Inaktiv', title: 'Medlem', admin: false, active: false },
                ],
            }]}
        />
    )
    const [, header, ...rows] = markup.split('grid-cols-(--member-columns)')
    return {
        header: {
            cells: cellsOf(header),
            handle: header.includes('<span data-handle='),
            titleForm: header.includes('<span data-title-form='),
            admin: header.includes('<span data-admin='),
            out: header.includes('<span data-out='),
        },
        rows: rows.map(row => ({
            cells: cellsOf(row),
            grip: row.includes('Dra for å flytte'),
            titleForm: row.includes('name="title"'),
            adminButton: /Fjern admin|Gjør til admin/.test(row),
            remove: /aria-label="Fjern [^"]* fra gruppen/.test(row),
            destroy: row.includes('aria-label="Slett medlemskapet'),
        })),
    }
}

/** How many elements stand right inside the element whose opening tag the markup starts in: a row's cells. */
function cellsOf(markup: string) {
    let depth = 0
    let cells = 0
    const inside = markup.slice(markup.indexOf('>') + 1)
    for (const [, closing, selfClosing] of Array.from(inside.matchAll(/<(\/?)[a-z][^\s>/]*[^>]*?(\/?)>/g))) {
        if (closing) {
            if (depth === 0) return cells
            depth -= 1
        } else {
            if (depth === 0) cells += 1
            if (!selfClosing) depth += 1
        }
    }
    return cells
}
