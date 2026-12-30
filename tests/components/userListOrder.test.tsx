import { below, isHandler, mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import { testSession } from 'tests/utils'
import { DomainContext } from '@/lib/sites/context'
import { Permission } from '@/prisma-generated-pn-types'
import { readExpandedOfAllTypes } from '@/services/groups/readExpandedOfAllTypes'
import { expandedImageIncluder } from '@/services/images/subservice/constants'
import { prisma } from '@/prisma-pn-client-instance'
import { userParamsFieldSchemas } from '@/services/users/schemas'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { act } from 'react'
import type { UserPageReader } from '@/contexts/paging/UserPaging'
import type { ExpandedGroup } from '@/services/groups/types'
import type { UserPagingReturn } from '@/services/users/types'
import type { ComponentProps } from 'react'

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

const filters = [
    { type: 'COMMITTEE', label: 'Komité', field: 'INPUT', firstOrder: 101 },
    { type: 'CLASS', label: 'Klasse', field: 'BUTTON', firstOrder: 104 },
    { type: 'STUDY_PROGRAMME', label: 'Studieprogram', field: 'BUTTON', firstOrder: 107 },
    { type: 'OMEGA_MEMBERSHIP_GROUP', label: 'Medlemskap', field: 'BUTTON', firstOrder: 110 },
] as const

const read = jest.fn<UserPageReader['read']>(() => Promise.resolve({ success: true, data: [] }))
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>
let early: { id: number, name: string }
let late: { id: number, name: string }
let shown: Record<typeof filters[number]['type'], ExpandedGroup[]>

beforeEach(async () => {
    const { default: UserList } = await loading
    const groups = await readExpandedOfAllTypes({ session: mockSession })
    const [one, other] = groups.CLASS ?? []
    if (!one || !other) throw new Error('Too few classes to pick from.')
    early = one
    late = other
    const of = (type: keyof typeof groups, firstOrder: number) =>
        (groups[type] ?? []).map(group => ({ ...group, firstOrder, order: firstOrder + 1 }))
    shown = {
        COMMITTEE: ['Vevcom', 'Contactor'].map((name, index) => (
            { ...one, id: -1 - index, groupType: 'COMMITTEE', name, firstOrder: 101, order: 102 }
        )),
        CLASS: [{ ...one, firstOrder: 104, order: 105 }, { ...other, firstOrder: 105, order: 106 }],
        STUDY_PROGRAMME: of('STUDY_PROGRAMME', 107),
        OMEGA_MEMBERSHIP_GROUP: of('OMEGA_MEMBERSHIP_GROUP', 110),
    }
    page = await mountedInFakeDocument(<UserList
        groups={{ ...groups, ...shown }}
        readPage={{ sessionLoading: false, read }}
    />)
})

afterEach(async () => {
    await page.unmount()
    read.mockResolvedValue({ success: true, data: [] })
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

describe.each(filters)('the filter «$label»', ({ type, label, field, firstOrder }) => {
    test('offers every group of its type and then «Alle», and asks for the one picked', async () => {
        expect(fieldOf(label).nodeName).toBe(field)
        await open(fieldOf(label))
        expect(offered()).toEqual([...shown[type].map(({ name }) => name), 'Alle'])

        await choose(firstOf(type).name)
        expect(lastAsked()).toEqual([{ groupId: firstOf(type).id, groupOrder: 'ACTIVE' }])

        await pick(label, 'Alle')
        expect(lastAsked()).toEqual([])
        expect(labels()).not.toContain('Orden')
    })

    test('has the orders of the group picked beside it, and asks for the one picked', async () => {
        expect(labels()).not.toContain('Orden')
        await pick(label, firstOf(type).name)
        expect(labels()[labels().indexOf(label) + 1]).toBe('Orden')

        await open(fieldOf('Orden'))
        expect(offered()).toEqual([`${firstOrder}`, `${firstOrder + 1}`, 'Alle aktive'])
        await choose(`${firstOrder}`)
        expect(lastAsked()).toEqual([{ groupId: firstOf(type).id, groupOrder: firstOrder }])
    })
})

test('the filters stand in their order, and are asked for together, each with its own order', async () => {
    expect(labels()).toEqual(['Navn', ...filters.map(({ label }) => label)])
    for (const { type, label } of filters) await pick(label, firstOf(type).name)
    expect(labels()).toEqual(['Navn', ...filters.flatMap(({ label }) => [label, 'Orden'])])

    let asked: ReturnType<typeof lastAsked> = filters.map(({ type }) => (
        { groupId: firstOf(type).id, groupOrder: 'ACTIVE' }
    ))
    expect(lastAsked()).toEqual(asked)
    for (const { type, label, firstOrder } of filters) {
        await open(fieldOf('Orden', label))
        await choose(`${firstOrder + 1}`)
        asked = asked?.map(group => (
            group.groupId === firstOf(type).id ? { ...group, groupOrder: firstOrder + 1 } : group
        ))
        expect(lastAsked()).toEqual(asked)
    }
})

describe('the relationship status', () => {
    const offeredStatuses = ['Singel', 'I et forhold', 'Det er komplisert', 'Alle']

    test('is asked for beside the groups, and not after «Alle»', async () => {
        const groups = { INTEREST_GROUP: [], MANUAL_GROUP: [], REVUE_SUB_GROUP: [], ...shown }
        await showOne({ showsRelationshipStatus: true, groups })
        await pick('Klasse', early.name)
        await open(fieldOf('Sivilstatus'))
        expect(offered()).toEqual(offeredStatuses)
        await choose('Singel')
        expect(read.mock.lastCall?.[0].details).toMatchObject({
            relationshipStatus: 'SINGLE',
            groups: [{ groupId: early.id, groupOrder: 'ACTIVE' }],
        })

        expect(page.all('BUTTON').map(textOf)).toContain('Filtre (2)')

        await pick('Sivilstatus', 'Alle')
        expect(read.mock.lastCall?.[0].details.relationshipStatus).toBeUndefined()
        expect(page.all('BUTTON').map(textOf)).toContain('Filtre (1)')
    })

    test('has a column after the class, empty for one who has not said', async () => {
        await showOne({ showsRelationshipStatus: true }, { relationshipStatus: 'TAKEN' })
        expect(page.all('TH').map(head => textOf(head).trim()).slice(-2)).toEqual(['Klasse', 'Sivilstatus'])
        expect(rowOfCells()[0]).toContain(' · Testprogram · I et forhold')
        expect(rowOfCells().at(-1)).toBe('I et forhold')

        await showOne({ showsRelationshipStatus: true }, { relationshipStatus: 'NOT_SPECIFIED' })
        expect(rowOfCells().at(-1)).toBe('')
    })

    test('is in no list that is not asked to show it, also when its read gives it', async () => {
        await showOne({}, { relationshipStatus: 'TAKEN' })
        expect(labels()).not.toContain('Sivilstatus')
        expect(rowOfCells().join()).not.toContain('I et forhold')
    })
})

describe('the columns of the list', () => {
    const plain = ['Navn', 'Brukernavn', 'Studie', 'Klasse']
    const cells = ['Kari Nordmann@list-columns · 1 · Testprogram', 'list-columns', 'Testprogram', '1']

    test('have a head, a cell in each row and the width of the loading row for each', async () => {
        await showOne({})
        expect(page.all('TH').map(head => textOf(head).trim())).toEqual(plain)
        expect(rowOfCells()).toEqual(cells)
        expect(widthOfLoadingRow()).toBe(plain.length)
    })

    test('begin with the check button and what the caller shows, when it gives them', async () => {
        await showOne({ onToggleClick: () => undefined, displayForUser: user => `nr. ${user.username}` })
        expect(page.all('TH').map(head => textOf(head).trim())).toEqual(['', '', ...plain])
        expect(rowOfCells()).toEqual(['', 'nr. list-columns', ...cells])
        expect(widthOfLoadingRow()).toBe(plain.length + 2)
    })

    test('are sorted by from the heads of the name and the username alone', async () => {
        await showOne({})
        const buttons = page.all('TH').map(head => below(head).find(node => node.nodeName === 'BUTTON'))
        expect(buttons.map(Boolean)).toEqual([true, true, false, false])

        await page.press('Brukernavn ')
        await page.press('Brukernavn ')
        expect(read.mock.lastCall?.[0].details.sort).toEqual({ field: 'username', direction: 'desc' })
        expect(page.all('TH').map(head => propsOf(head)['aria-sort']))
            .toEqual([undefined, 'descending', undefined, undefined])
    })
})

/** The list anew, with one user in it. */
async function showOne(
    props: Partial<ComponentProps<Awaited<typeof loading>['default']>>,
    user: Partial<UserPagingReturn> = {},
) {
    const { default: UserList } = await loading
    read.mockResolvedValue({ success: true, data: [{ ...await listedUser(), ...user }] })
    await page.render(<UserList key={JSON.stringify(user)} readPage={{ sessionLoading: false, read }} {...props} />)
}

async function listedUser(): Promise<UserPagingReturn> {
    const image = await prisma.image.findFirstOrThrow({ include: expandedImageIncluder })
    return {
        id: 1,
        username: 'list-columns',
        firstname: 'Kari',
        lastname: 'Nordmann',
        flairs: [],
        image,
        class: 'ONE',
        studyProgramme: 'Testprogram',
    }
}

function rowOfCells() {
    const [row] = page.all('TBODY').flatMap(body => body.children ?? [])
    return (row?.children ?? []).map(textOf)
}

function widthOfLoadingRow() {
    return page.all('TD').map(cell => propsOf(cell).colSpan).find(width => width !== undefined)
}

function firstOf(type: keyof typeof shown) {
    const [group] = shown[type]
    if (!group) throw new Error(`No group of the type ${type}.`)
    return group
}

function lastAsked() {
    return read.mock.lastCall?.[0].details.groups
}

function labels() {
    return page.all('LABEL').map(textOf)
}

async function pick(field: string, option: string) {
    await open(fieldOf(field))
    await choose(option)
}

/** A field that is searched in opens when it is focused, and any other when it is pressed. */
async function open(field: ReturnType<typeof fieldOf>) {
    const { onFocus } = propsOf(field)
    if (isHandler(onFocus)) await act(() => Promise.resolve(onFocus()))
    else await page.press(field)
}

function options() {
    return page.all('BUTTON').filter(button => propsOf(button).role === 'option')
}

function offered() {
    return options().map(textOf)
}

async function choose(name: string) {
    const option = options().find(button => textOf(button) === name)
    if (!option) throw new Error(`No option "${name}".`)
    await page.press(option)
}

/** The field with that label, or the first of them after the field labelled `after`. */
function fieldOf(name: string, after?: string) {
    const start = after === undefined ? 0 : labels().indexOf(after)
    const label = page.all('LABEL').slice(start).find(node => textOf(node) === name)
    const field = [...page.all('BUTTON'), ...page.all('INPUT')]
        .find(node => label && propsOf(node).id === propsOf(label).htmlFor)
    if (!field) throw new Error(`No field "${name}".`)
    return field
}
