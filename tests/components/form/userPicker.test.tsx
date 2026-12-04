import { beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { Children, isValidElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { UserName } from '@/components/User/UserList/UserPicker'
import type React from 'react'
import type { ReactElement, ReactNode } from 'react'

type HandedList = {
    selected?: readonly number[],
    onToggleClick?: (user: UserName) => void,
    onRowClick?: ((user: UserName) => void) | null,
    readPage?: unknown,
}

let mockList: HandedList | undefined
let mockStates: unknown[] = []
let mockStateAt = 0

// A render on the server keeps no state between renders, so the picker's state is kept here between them, also when the
// picker is called as a function to find its chips. The list reads users through the server, so it is replaced by one
// that hands over what it is given. The picker is imported after the mocks, since an import at the top is run before them.
jest.mock('react', () => ({
    ...jest.requireActual<typeof React>('react'),
    useState: (initial: unknown) => {
        const at = mockStateAt++
        if (mockStates.length <= at) mockStates.push(initial)
        return [mockStates[at], (update: (previous: unknown) => unknown) => {
            mockStates[at] = update(mockStates[at])
        }]
    },
}))
jest.mock('../../../src/app/_components/User/UserList/UserList', () => ({
    __esModule: true,
    default: (props: HandedList) => {
        mockList = props
        return null
    },
}))
const loading = import('@/components/User/UserList/UserPicker')
let UserPicker: Awaited<typeof loading>['default']

beforeAll(async () => {
    UserPicker = (await loading).default
})

beforeEach(() => {
    mockStates = []
    mockList = undefined
})

const kari = { id: 3, firstname: 'Kari', lastname: 'Nordmann' }
const ola = { id: 4, firstname: 'Ola', lastname: 'Hansen' }

describe('the user picker', () => {
    test('names a user selected by the users it is given, and by the list once the list has handed it over', () => {
        const onToggle = jest.fn()
        const picker = renderedPicker([3, 4], { known: [kari], onToggle })
        expect(picker.markup()).toContain('Kari Nordmann')
        expect(picker.markup()).toContain('Bruker 4')

        mockList?.onToggleClick?.(ola)
        expect(onToggle.mock.calls).toEqual([[ola]])
        expect(picker.markup()).toContain('Ola Hansen')
    })

    test('says none is selected, and hands the list what is selected, its reader and the toggle for a row too', () => {
        const readPage = {
            sessionLoading: false,
            read: jest.fn(() => Promise.resolve({ success: true as const, data: [] })),
        }
        const picker = renderedPicker([], { readPage })

        expect(picker.markup()).toContain('Ingen er valgt.')
        expect(mockList?.selected).toEqual([])
        expect(mockList?.readPage).toBe(readPage)
        expect(mockList?.onRowClick).toBe(mockList?.onToggleClick)
    })

    test('says which user a chip\'s cross removes', () => {
        const onRemove = jest.fn()
        const picker = renderedPicker([3, 4], { known: [kari, ola], onRemove })

        const cross = findElement(picker.element(), element => element.props['aria-label'] === 'Fjern Ola Hansen')
        cross?.props.onClick?.()
        expect(onRemove.mock.calls).toEqual([[4]])
    })
})

function renderedPicker(selected: number[], props: Partial<Parameters<typeof UserPicker>[0]>) {
    const element = () => {
        mockStateAt = 0
        return UserPicker({ label: 'Medlemmer', selected, onToggle: jest.fn(), onRemove: jest.fn(), ...props })
    }
    return { element, markup: () => renderToStaticMarkup(element()) }
}

type Element = ReactElement<{ 'aria-label'?: string, onClick?: () => void, children?: ReactNode }>

function findElement(node: ReactNode, matches: (element: Element) => boolean): Element | undefined {
    return Children.toArray(node).reduce<Element | undefined>((found, child) => {
        if (found || !isValidElement<Element['props']>(child)) return found
        return matches(child) ? child : findElement(child.props.children, matches)
    }, undefined)
}
