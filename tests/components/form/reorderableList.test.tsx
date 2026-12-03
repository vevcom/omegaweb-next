import { createFormStore } from '@/components/Form/Declared/formStore'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type React from 'react'
import type { ReactNode } from 'react'

type GroupProps = { values: number[], onReorder: (order: number[]) => void, children?: ReactNode }
type ItemProps = { onDragEnd: () => void, children?: ReactNode }

let mockGroup: GroupProps | undefined
let mockItems: ItemProps[] = []
let mockUseState: ((initial: unknown) => [unknown, (next: unknown) => void]) | undefined

// A render on the server keeps no state between renders, so the list is rendered by `renderedAsInPage`, whose
// `useState` stands in for React's while it renders. Dragging needs a DOM, so the drag is done through the
// props the list hands framer-motion. The list is imported after them, since an import at the top is run before them.
jest.mock('react', () => {
    const actual = jest.requireActual<typeof React>('react')
    return {
        ...actual,
        useState: (initial: unknown) => (mockUseState ? mockUseState(initial) : actual.useState(initial)),
    }
})
jest.mock('framer-motion', () => ({
    Reorder: {
        Group: (props: GroupProps) => {
            mockGroup = props
            return props.children
        },
        Item: (props: ItemProps) => {
            mockItems.push(props)
            return props.children
        },
    },
    useDragControls: () => ({ start: () => undefined }),
}))
jest.mock('../../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: jest.fn(), push: jest.fn() }),
}))
const loadingList = import('@/components/UI/ReorderableList')
let ReorderableList: Awaited<typeof loadingList>['default']

beforeAll(async () => {
    ReorderableList = (await loadingList).default
})

describe('a reorderable list that hands its order to whoever holds the items', () => {
    test('shows the order the holder keeps, also when the holder refuses a drop at once', () => {
        const refusingThreeFirst = (values: Record<string, unknown>) => (
            Array.isArray(values.ids) && values.ids[0] === 3 ? [{ message: 'Tre først er avvist', path: ['ids'] }] : []
        )
        const save = jest.fn(() => Promise.resolve([]))
        const store = createFormStore(
            refusingThreeFirst,
            { ids: [1, 2, 3] },
            { delayMs: 1000, save },
            undefined,
            { revertToDefaultsOnError: true },
        )
        store.mount('ids', [])
        // The list is given the very array the form holds, as the order kind gives it while the order is the same.
        const list = renderedAsInPage(() => <ReorderableList
            items={idsIn(store.value('ids'))}
            getId={id => id}
            onReorder={order => {
                store.setValue('ids', order)
                store.leave('ids')
            }}
            renderItem={id => id}
        />)

        mockGroup?.onReorder([3, 1, 2])
        list.render()
        expect(mockGroup?.values).toEqual([3, 1, 2])
        mockItems[0].onDragEnd()
        list.render()

        expect(store.value('ids')).toEqual([1, 2, 3])
        expect(mockGroup?.values).toEqual([1, 2, 3])
        expect(save).not.toHaveBeenCalled()
    })
})

const NONE: number[] = []

function idsIn(value: unknown) {
    return isIds(value) ? value : NONE
}

function isIds(value: unknown): value is number[] {
    return Array.isArray(value) && value.every(id => typeof id === 'number')
}

/**
 * The element as a page renders it: its state is kept between renders, and a render that sets it is rendered
 * again before it is taken as shown.
 */
function renderedAsInPage(element: () => ReactNode) {
    const states = new Map<number, unknown>()
    let hook = 0
    let stale = true
    render()
    return { render: () => {
        stale = true
        render()
    } }

    function render() {
        while (stale) {
            stale = false
            hook = 0
            mockItems = []
            mockUseState = useKeptState
            renderToStaticMarkup(element())
            mockUseState = undefined
        }
    }

    function useKeptState(initial: unknown): [unknown, (next: unknown) => void] {
        const at = hook++
        if (!states.has(at)) states.set(at, initial)
        return [states.get(at), next => {
            states.set(at, next)
            stale = true
        }]
    }
}
