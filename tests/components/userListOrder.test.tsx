import { mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import { testSession } from 'tests/utils'
import { DomainContext } from '@/lib/sites/context'
import { Permission } from '@/prisma-generated-pn-types'
import { readExpandedOfAllTypes } from '@/services/groups/readExpandedOfAllTypes'
import { userParamsFieldSchemas } from '@/services/users/schemas'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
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

const read = jest.fn<UserPageReader['read']>(() => Promise.resolve({ success: true, data: [] }))
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>
let early: { id: number, name: string }
let late: { id: number, name: string }

beforeEach(async () => {
    const { default: UserList } = await loading
    const groups = await readExpandedOfAllTypes({ session: mockSession })
    const [one, other] = groups.CLASS ?? []
    if (!one || !other) throw new Error('Too few classes to pick from.')
    early = one
    late = other
    page = await mountedInFakeDocument(<UserList
        groups={{
            ...groups,
            CLASS: [{ ...one, firstOrder: 104, order: 105 }, { ...other, firstOrder: 105, order: 106 }],
        }}
        readPage={{ sessionLoading: false, read }}
    />)
})

afterEach(async () => {
    await page.unmount()
})

test('«Alle aktive» after an order asks for the active members of the group again', async () => {
    await pick('Klasse', early.name)
    await pick('Orden', '105')
    expect(lastAsked()).toEqual([{ groupId: early.id, groupOrder: 105 }])

    await pick('Orden', 'Alle aktive')
    expect(lastAsked()).toEqual([{ groupId: early.id, groupOrder: 'ACTIVE' }])
    expect(userParamsFieldSchemas.shape.groups.safeParse(lastAsked()).success).toBe(true)
})

test('a class picked again after «Alle» is asked for without the order it had, which is not shown', async () => {
    await pick('Klasse', early.name)
    await pick('Orden', '105')
    await pick('Klasse', 'Alle')
    expect(lastAsked()).toEqual([])

    await pick('Klasse', early.name)
    expect(lastAsked()).toEqual([{ groupId: early.id, groupOrder: 'ACTIVE' }])
    expect(textOf(fieldOf('Orden'))).toBe('Alle aktive')
})

test('another class keeps an order it has, and is asked for without one it does not have', async () => {
    await pick('Klasse', early.name)
    await pick('Orden', '105')
    await pick('Klasse', late.name)
    expect(lastAsked()).toEqual([{ groupId: late.id, groupOrder: 105 }])
    expect(textOf(fieldOf('Orden'))).toBe('105')

    await pick('Orden', '106')
    await pick('Klasse', early.name)
    expect(lastAsked()).toEqual([{ groupId: early.id, groupOrder: 'ACTIVE' }])
    expect(textOf(fieldOf('Orden'))).toBe('Alle aktive')
})

function lastAsked() {
    return read.mock.lastCall?.[0].details.groups
}

async function pick(field: string, option: string) {
    await page.press(fieldOf(field))
    await page.press(option)
}

function fieldOf(name: string) {
    const label = page.labelled('LABEL', name)
    const field = page.all('BUTTON').find(button => propsOf(button).id === propsOf(label).htmlFor)
    if (!field) throw new Error(`No field "${name}".`)
    return field
}
