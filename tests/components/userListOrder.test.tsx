import { mountedInFakeDocument, propsOf } from 'tests/fakeDocument'
import { testSession } from 'tests/utils'
import { DomainContext } from '@/lib/sites/context'
import { Permission } from '@/prisma-generated-pn-types'
import { prisma } from '@/prisma-pn-client-instance'
import { readExpandedOfAllTypes } from '@/services/groups/readExpandedOfAllTypes'
import { userParamsFieldSchemas } from '@/services/users/schemas'
import { expect, jest, test } from '@jest/globals'
import type { UserPageReader } from '@/contexts/paging/UserPaging'

// The end of a list is always in view.
Object.assign(globalThis, {
    IntersectionObserver: class {
        constructor(private readonly tell: (entries: unknown[]) => void) {}
        observe(target: unknown) {
            this.tell([{ target, isIntersecting: true, intersectionRatio: 1 }])
        }
        unobserve() {}
        disconnect() {}
    },
})

const mockSession = testSession({ permissions: Object.values(Permission) })
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/users')

// The session, the router and the domain are read from providers a page has. The list is imported after the mocks.
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => ({ loading: false, session: mockSession }) }))
jest.mock('../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => ({}) }))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
jest.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }))
const loading = import('@/components/User/UserList/UserList')

test('«Alle aktive» after an order asks for the active members of the group again', async () => {
    const { default: UserList } = await loading
    const { groupId, group: { order } } = await prisma.class.findFirstOrThrow({ include: { group: true } })
    const groups = await readExpandedOfAllTypes({ session: mockSession })
    const name = groups.CLASS?.find(group => group.id === groupId)?.name
    if (!name) throw new Error('No class to pick.')
    const read = jest.fn<UserPageReader['read']>(() => Promise.resolve({ success: true, data: [] }))
    const lastAsked = () => read.mock.lastCall?.[0].details.groups

    const page = await mountedInFakeDocument(<UserList groups={groups} readPage={{ sessionLoading: false, read }} />)
    const pick = async (field: string, option: string) => {
        const label = page.labelled('LABEL', field)
        const trigger = page.all('BUTTON').find(button => propsOf(button).id === propsOf(label).htmlFor)
        if (!trigger) throw new Error(`No field "${field}".`)
        await page.press(trigger)
        await page.press(option)
    }
    await pick('Klasse', name)
    await pick('Orden', String(order))
    expect(lastAsked()).toEqual([{ groupId, groupOrder: order }])

    await pick('Orden', 'Alle aktive')
    expect(lastAsked()).toEqual([{ groupId, groupOrder: 'ACTIVE' }])
    expect(userParamsFieldSchemas.shape.groups.safeParse(lastAsked()).success).toBe(true)
    await page.unmount()
})
