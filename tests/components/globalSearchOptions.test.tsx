import { mountedInFakeDocument, propsOf, toldAsDialog } from 'tests/fakeDocument'
import { eventSearchOptions } from '@/services/events/searchOptions'
import { appHref } from '@/lib/sites/href'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { ReactNode } from 'react'
import type { SearchCategory } from '@/services/search/constants'

// The search window is imported after the mocks, since an import at the top is run before them.
const mockSearchAll = jest.fn<(input: object) => Promise<object>>().mockResolvedValue({ success: true, data: [] })
const mockPush = jest.fn()
jest.mock('../../src/hooks/capabilities/useAction', () => ({
    __esModule: true,
    default: () => ({ authorized: true, sessionLoading: false, run: mockSearchAll }),
}))
jest.mock('../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => ({ push: mockPush }) }))
jest.mock('../../src/app/_components/SiteLink/SiteLink', () => ({
    __esModule: true,
    default: ({ children }: { children: ReactNode }) => <a>{children}</a>,
}))
jest.mock('../../src/app/_components/ScrollIndicator/ScrollArea', () => ({
    __esModule: true,
    default: ({ children }: { children: ReactNode }) => children,
}))
const loading = import('@/app/(omegaweb)/GlobalSearch')

const { label, shortLabel } = eventSearchOptions.includeArchive

beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate'] })
    mockSearchAll.mockClear()
    mockPush.mockClear()
})
afterEach(() => {
    jest.useRealTimers()
})

describe('the options in the search window', () => {
    test('are those of the categories in view, and what is switched on is sent until the window is closed', async () => {
        const search = await openedSearch(['users', 'events'])
        expect(search.boxes()).toEqual([false])
        expect(search.text()).toContain(label)
        expect(search.text()).toContain(`↵ ${shortLabel}`)

        await search.type('fest')
        expect(mockSearchAll).toHaveBeenLastCalledWith({
            params: { query: 'fest', categoryOptions: {}, category: undefined },
        })
        await search.tick()
        expect(search.boxes()).toEqual([true])
        expect(mockSearchAll).toHaveBeenLastCalledWith({
            params: { query: 'fest', categoryOptions: { events: ['includeArchive'] }, category: undefined },
        })

        await search.press('Brukere')
        expect(search.boxes()).toEqual([])
        expect(search.text()).not.toContain(shortLabel)
        await search.press('Arrangementer')
        expect(search.boxes()).toEqual([true])

        await search.press('Lukk søk')
        await search.press('Søk')
        expect(search.boxes()).toEqual([false])
        await search.unmount()
    })

    test('Alt and Enter switches the first one, and opens the marked result where there is none', async () => {
        const search = await openedSearch(['users', 'events'])
        await search.pressAltEnter()
        expect(search.boxes()).toEqual([true])
        await search.pressAltEnter()
        expect(search.boxes()).toEqual([false])
        expect(mockPush).not.toHaveBeenCalled()

        await search.press('Navigasjon')
        expect(search.boxes()).toEqual([])
        await search.pressAltEnter()
        expect(mockPush).toHaveBeenCalledWith('/events')
        await search.unmount()
    })

    test('are not there for one who may not search the category that has them', async () => {
        const search = await openedSearch(['users'])
        expect(search.boxes()).toEqual([])
        await search.unmount()
    })
})

test('the search window is a modal dialog, which Escape and a press outside close', async () => {
    const search = await openedSearch(['users'])
    const dialogs = () => search.all('DIALOG')
    expect(dialogs().flatMap(toldAsDialog)).toEqual([{ name: 'showModal', inDocument: true }])

    await search.tell(dialogs()[0], 'onCancel')
    expect(dialogs()).toEqual([])

    await search.press('Søk')
    await search.tell(dialogs()[0], 'onPointerDown')
    await search.tell(dialogs()[0], 'onClick')
    expect(dialogs()).toEqual([])
    await search.unmount()
})

async function openedSearch(categories: SearchCategory[]) {
    const { OmegaGlobalSearchProvider, OmegaSearchButton, OmegaGlobalSearch } = await loading
    const page = await mountedInFakeDocument(
        <OmegaGlobalSearchProvider>
            <OmegaSearchButton />
            <OmegaGlobalSearch navItems={[{ name: 'Hendelser', href: appHref('/events') }]} categories={categories} />
        </OmegaGlobalSearchProvider>
    )
    // The window scrolls the picked tab into view, which there is no layout to do in.
    Object.assign(HTMLElement.prototype, { querySelector: () => null })
    await page.press('Søk')

    const inputs = (type: string) => page.all('INPUT').filter(input => propsOf(input).type === type)
    const heard = (type: string, handler: string, event: object) => act(() => {
        const handle = propsOf(inputs(type)[0])[handler]
        if (!isHandler(handle)) throw new Error(`No ${handler} on the ${type} input.`)
        return Promise.resolve(handle({ preventDefault: () => undefined, ...event }))
    })
    return {
        ...page,
        boxes: () => inputs('checkbox').map(box => propsOf(box).checked),
        type: async (value: string) => {
            await page.typeIn(inputs('text')[0], value)
            await act(() => Promise.resolve(jest.advanceTimersByTime(300)))
        },
        tick: () => heard('checkbox', 'onChange', { target: { checked: true } }),
        pressAltEnter: () => heard('text', 'onKeyDown', { key: 'Enter', altKey: true }),
    }
}

function isHandler(value: unknown): value is (event: object) => unknown {
    return typeof value === 'function'
}
