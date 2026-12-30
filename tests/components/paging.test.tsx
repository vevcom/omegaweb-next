import { mountedInFakeDocument, propsOf } from 'tests/fakeDocument'
import { Paging } from '@/components/Paging/Paging'
import { PagingContext } from '@/contexts/paging/PagingContext'
import { createActionError } from '@/services/actionError'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { act } from 'react'
import type { PagingReader } from '@/contexts/paging/MakePaging'
import type { ReactNode } from 'react'

type Row = { id: number }
type Details = { from: number }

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

const RowPaging = PagingContext.fromReader<Row, Row, Details>({ getCursor: ({ lastElement }) => lastElement })
const OtherPaging = PagingContext.fromReader<Row, Row, Details>({ getCursor: ({ lastElement }) => lastElement })

const pageSize = 2
const noRows: Row[] = []
const start: Details = { from: 1 }
const more = 'Last inn flere'

/** The ids the server has, and each page asked of it, by the row it is after. */
let stored: number[] = []
let asked: (number | null)[] = []
let page: Awaited<ReturnType<typeof mountedInFakeDocument>> | null = null
const read = jest.fn<PagingReader<Row, Row, Details>['read']>()

beforeEach(() => {
    stored = [1, 2, 3, 4, 5]
    asked = []
    read.mockReset().mockImplementation(({ page: { cursor }, details }) => {
        asked.push(cursor?.id ?? null)
        const after = stored.filter(id => id >= details.from && id > (cursor?.id ?? 0))
        return Promise.resolve({ success: true, data: rows(...after.slice(0, pageSize)) })
    })
})

afterEach(async () => {
    await page?.unmount()
    page = null
})

describe('Paging.LoadMore', () => {
    test('loads the next page on its button alone, until a page is not full', async () => {
        const list = await shown(<Mounted first={rows(1, 2)}><Loaded /></Mounted>)
        expect([list.text(), asked]).toEqual([`[1][2]${more}`, []])

        await list.press(more)
        expect([list.text(), asked]).toEqual([`[1][2][3][4]${more}`, [2]])
        await list.press(more)
        expect([list.text(), asked]).toEqual(['[1][2][3][4][5]', [2, 4]])
    })

    test('offers no more after a first page that is not full', async () => {
        const list = await shown(<Mounted first={rows(1)}><Loaded /></Mounted>)
        expect(list.text()).toBe('[1]')
    })

    test('keeps the focus on its button while a page is loaded, and loads one page for several presses', async () => {
        let answer: (rowsRead: Row[]) => void = () => undefined
        read.mockImplementation(() => new Promise(resolve => {
            answer = data => resolve({ success: true, data })
        }))
        const list = await shown(<Mounted first={rows(1, 2)}><Loaded /></Mounted>)

        list.focusOn(list.labelled('BUTTON', more))
        await act(() => Promise.all([list.press(more), list.press(more)]))
        await list.press(more)
        const { disabled, 'aria-disabled': saysDisabled } = propsOf(list.labelled('BUTTON', more))
        expect([disabled, saysDisabled, list.focused()]).toEqual([undefined, true, `BUTTON ${more}`])
        expect(read).toHaveBeenCalledTimes(1)

        await act(() => Promise.resolve(answer(rows(3, 4))))
        expect(list.text()).toBe(`[1][2][3][4]${more}`)
        expect(propsOf(list.labelled('BUTTON', more))['aria-disabled']).toBe(false)
        expect(list.focused()).toBe(`BUTTON ${more}`)
    })

    test('keeps the focus on its button after a page that failed, and while it is read again', async () => {
        let answer: () => void = () => undefined
        read.mockResolvedValueOnce(createActionError('UNKNOWN ERROR'))
        read.mockImplementation(() => new Promise(resolve => {
            answer = () => resolve({ success: true, data: rows(3, 4) })
        }))
        const list = await shown(<Mounted first={rows(1, 2)}><Loaded /></Mounted>)

        list.focusOn(list.labelled('BUTTON', more))
        await list.press(more)
        expect(list.text()).toBe(`[1][2]En ukjent feil har oppstått${more}`)
        expect(list.focused()).toBe(`BUTTON ${more}`)
        await list.press(more)
        await list.press(more)
        expect(list.focused()).toBe(`BUTTON ${more}`)
        await act(() => Promise.resolve(answer()))
        expect(list.text()).toBe(`[1][2][3][4]${more}`)
        expect(read).toHaveBeenCalledTimes(2)
    })

    test('keeps the rows and says why a page was refused, and offers no more where it would be again', async () => {
        read.mockResolvedValue(createActionError('BAD PARAMETERS', 'Listen er stengt'))
        const list = await shown(<Mounted first={rows(1, 2)}><Loaded /></Mounted>)

        await list.press(more)
        expect(list.text()).toBe('[1][2]Listen er stengt')
        expect(list.all('P').map(line => propsOf(line).role)).toEqual(['alert'])
    })

    test('reads a page that failed again on its button, after the rows there are', async () => {
        read.mockResolvedValueOnce(createActionError('UNKNOWN ERROR'))
        const list = await shown(<Mounted first={rows(1, 2)}><Loaded /></Mounted>)

        await list.press(more)
        expect([list.text(), asked]).toEqual([`[1][2]En ukjent feil har oppstått${more}`, []])
        await list.press(more)
        expect([list.text(), asked]).toEqual([`[1][2][3][4]${more}`, [2]])
    })

    test('leaves out the rows whoever mounts the paging has rendered', async () => {
        const list = await shown(<Mounted first={rows(1, 2)} renderedPages={1}><Loaded /></Mounted>)

        await list.press(more)
        expect(list.text()).toBe(`[3][4]${more}`)
    })
})

describe('Paging.EndlessScroll', () => {
    test('says why a page failed, and reads that page again on its button alone, after the rows there are', async () => {
        read.mockResolvedValueOnce(createActionError('UNKNOWN ERROR'))
        const list = await shown(<Mounted first={rows(1, 2)}><Scrolled /></Mounted>)
        expect([list.text(), asked]).toEqual([`[1][2]En ukjent feil har oppstått${more}`, []])

        await list.press(more)
        expect(list.text()).toContain('[1][2][3][4][5]')
        expect(list.text()).not.toContain('En ukjent feil har oppstått')
        expect(asked).toEqual([2, 4])
    })

    test('keeps the focus on its button while the failed page is read again, and after', async () => {
        let answer: () => void = () => undefined
        read.mockResolvedValueOnce(createActionError('UNKNOWN ERROR'))
        read.mockImplementation(() => new Promise(resolve => {
            answer = () => resolve({ success: true, data: rows(3) })
        }))
        const list = await shown(<Mounted first={rows(1, 2)}><Scrolled /></Mounted>)

        list.focusOn(list.labelled('BUTTON', more))
        await list.press(more)
        expect(list.text()).toContain('Laster inn flere...')
        expect(list.focused()).toBe(`BUTTON ${more}`)
        await act(() => Promise.resolve(answer()))
        expect(list.text()).toContain('[1][2][3]')
        expect(list.focused()).toBe(`BUTTON ${more}`)
    })

    test('says it again, and still has its button, when the page fails again', async () => {
        read.mockResolvedValue(createActionError('UNKNOWN ERROR'))
        const list = await shown(<Mounted first={rows(1, 2)}><Scrolled /></Mounted>)

        await list.press(more)
        expect(list.text()).toBe(`[1][2]En ukjent feil har oppstått${more}`)
        expect(read).toHaveBeenCalledTimes(2)
    })

    test('reads the failed page once when its button is pressed twice before the list has drawn anew', async () => {
        read.mockResolvedValueOnce(createActionError('UNKNOWN ERROR'))
        const list = await shown(<Mounted first={rows(1, 2)}><Scrolled /></Mounted>)
        read.mockClear().mockResolvedValue({ success: true, data: rows(3) })

        await act(() => Promise.all([list.press(more), list.press(more)]))
        expect(list.text()).toContain('[1][2][3]')
        expect(read.mock.calls.filter(([{ page: { cursor } }]) => cursor?.id === 2)).toHaveLength(1)
    })

    test('has its button after a refusal of the authorizer, and not after one that stands', async () => {
        read.mockResolvedValue(createActionError('UNAUTHENTICATED'))
        const signedOut = await shown(<Mounted first={rows(1, 2)}><Scrolled /></Mounted>)
        expect(signedOut.text()).toBe(`[1][2]Du er ikke innlogget${more}`)

        read.mockResolvedValue(createActionError('BAD PARAMETERS', 'Listen er stengt'))
        const refused = await shown(<Mounted first={rows(1, 2)}><Scrolled /></Mounted>)
        expect(refused.text()).toBe('[1][2]Listen er stengt')
    })
})

describe('Paging.Empty', () => {
    const searched = <Mounted><Paging.Empty paging={RowPaging}>Ingen treff.</Paging.Empty><Scrolled /></Mounted>

    test('shows its children once the list is loaded and nothing was found', async () => {
        let answer: () => void = () => undefined
        read.mockImplementation(() => new Promise(resolve => {
            answer = () => resolve({ success: true, data: [] })
        }))
        const list = await shown(searched)
        expect(list.text()).not.toContain('Ingen treff.')

        await act(() => Promise.resolve(answer()))
        expect(list.text()).toContain('Ingen treff.')
    })

    test('shows nothing when rows were found, or when the list could not be read', async () => {
        const found = await shown(searched)
        expect(found.text()).toContain('[1][2][3][4][5]')
        expect(found.text()).not.toContain('Ingen treff.')

        read.mockResolvedValue(createActionError('BAD PARAMETERS', 'Listen er stengt'))
        const refused = await shown(searched)
        expect(refused.text()).toContain('Listen er stengt')
        expect(refused.text()).not.toContain('Ingen treff.')
    })
})

describe('what reads a list anew', () => {
    test('Paging.useDetails gives the details, and reads the list from its start with those set', async () => {
        const list = await shown(<Mounted><FromFour /><Scrolled /></Mounted>)
        expect(list.text()).toContain('[1][2][3][4][5]')
        asked = []

        await list.press('Fra 1')
        expect(list.text()).toContain('Fra 4[4][5]')
        expect(asked[0]).toBeNull()
    })

    test('Paging.useRefetch reads what is stored now, and drops what was read before', async () => {
        const list = await shown(<Mounted><Refetch /><Scrolled /></Mounted>)
        expect(list.text()).toContain('[1][2][3][4][5]')

        stored = [2, 6]
        await list.press('Les på nytt')
        expect(list.text()).toContain('Les på nytt[2][6]')
    })
})

test('Paging.useRows gives the rows loaded so far, also those whoever mounts the paging has rendered', async () => {
    const list = await shown(<Mounted first={rows(1, 2)} renderedPages={1}><Counted /><Loaded /></Mounted>)
    expect(list.text()).toBe(`2 rader${more}`)

    await list.press(more)
    expect(list.text()).toBe(`4 rader[3][4]${more}`)
})

test('a part throws outside the provider of its own paging', async () => {
    const outside = 'not inside the Paging.Provider of its paging'
    const ofAnother = <Mounted><Paging.Empty paging={OtherPaging}>Ingen treff.</Paging.Empty></Mounted>

    await expect(mountedInFakeDocument(<Loaded />)).rejects.toThrow(outside)
    await expect(mountedInFakeDocument(ofAnother)).rejects.toThrow(outside)
})

async function shown(content: ReactNode) {
    await page?.unmount()
    page = await mountedInFakeDocument(content)
    return page
}

function Mounted({ first = noRows, renderedPages = 0, children }: {
    first?: Row[],
    renderedPages?: number,
    children: ReactNode,
}) {
    return <Paging.Provider
        paging={RowPaging}
        reader={{ sessionLoading: false, read }}
        serverRenderedData={first}
        startPage={{ page: renderedPages, pageSize }}
        details={start}
    >
        {children}
    </Paging.Provider>
}

function Loaded() {
    return <Paging.LoadMore paging={RowPaging} renderer={row => `[${row.id}]`} />
}

function Scrolled() {
    return <Paging.EndlessScroll paging={RowPaging} renderer={row => `[${row.id}]`} />
}

function FromFour() {
    const { details, setDetails } = Paging.useDetails(RowPaging)
    return <button type="button" onClick={() => setDetails({ from: 4 })}>{`Fra ${details.from}`}</button>
}

function Refetch() {
    const refetch = Paging.useRefetch(RowPaging)
    return <button type="button" onClick={() => void refetch()}>Les på nytt</button>
}

function Counted() {
    return `${Paging.useRows(RowPaging).length} rader`
}

function rows(...ids: number[]): Row[] {
    return ids.map(id => ({ id }))
}
