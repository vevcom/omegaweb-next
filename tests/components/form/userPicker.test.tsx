import { mountedInFakeDocument } from 'tests/fakeDocument'
import { afterEach, beforeAll, describe, expect, jest, test } from '@jest/globals'
import { act } from 'react'
import type { UserName } from '@/components/User/UserList/UserPicker'

type HandedList = {
    selected?: readonly number[],
    onToggleClick?: (user: UserName) => void,
    onRowClick?: ((user: UserName) => void) | null,
    readPage?: unknown,
}

let mockList: HandedList | undefined

// The list reads users through the server, so it is replaced by one that hands over what it is given. The picker is
// imported after the mock, since an import at the top is run before it.
jest.mock('../../../src/app/_components/User/UserList/UserList', () => ({
    __esModule: true,
    default: (props: HandedList) => {
        mockList = props
        return null
    },
}))
const loading = import('@/components/User/UserList/UserPicker')
let UserPicker: Awaited<typeof loading>['default']
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeAll(async () => {
    UserPicker = (await loading).default
})

afterEach(async () => {
    await page.unmount()
    mockList = undefined
})

const kari = { id: 3, firstname: 'Kari', lastname: 'Nordmann' }
const ola = { id: 4, firstname: 'Ola', lastname: 'Hansen' }

describe('the user picker', () => {
    test('names a user selected by the users it is given, and by the list once the list has handed it over', async () => {
        const onToggle = jest.fn()
        await showPicker([3, 4], { known: [kari], onToggle })
        expect(page.text()).toContain('Kari Nordmann')
        expect(page.text()).toContain('Bruker 4')

        await act(() => Promise.resolve(mockList?.onToggleClick?.(ola)))
        expect(onToggle.mock.calls).toEqual([[ola]])
        expect(page.text()).toContain('Ola Hansen')
    })

    test('says none is selected, and hands the list what is selected, its reader and the toggle for a row too', async () => {
        const readPage = {
            sessionLoading: false,
            read: jest.fn(() => Promise.resolve({ success: true as const, data: [] })),
        }
        await showPicker([], { readPage })

        expect(page.text()).toContain('Ingen er valgt.')
        expect(mockList?.selected).toEqual([])
        expect(mockList?.readPage).toBe(readPage)
        expect(mockList?.onRowClick).toBe(mockList?.onToggleClick)
    })

    test('says which user a chip\'s cross removes', async () => {
        const onRemove = jest.fn()
        await showPicker([3, 4], { known: [kari, ola], onRemove })

        await page.press('Fjern Ola Hansen')
        expect(onRemove.mock.calls).toEqual([[4]])
    })
})

async function showPicker(selected: number[], props: Partial<Parameters<typeof UserPicker>[0]>) {
    page = await mountedInFakeDocument(
        <UserPicker label="Medlemmer" selected={selected} onToggle={jest.fn()} onRemove={jest.fn()} {...props} />
    )
}
