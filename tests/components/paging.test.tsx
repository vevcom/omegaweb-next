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

    test('cannot be pressed again while a page is under way', async () => {
        let answer: (rowsRead: Row[]) => void = () => undefined
        read.mockImplementation(() => new Promise(resolve => {
            answer = data => resolve({ success: true, data })
        }))
        const list = await shown(<Mounted first={rows(1, 2)}><Loaded /></Mounted>)

        await list.press(more)
        expect(propsOf(list.labelled('BUTTON', more)).disabled).toBe(true)
        await act(() => Promise.resolve(answer(rows(3, 4))))
        expect(list.text()).toBe(`[1][2][3][4]${more}`)
        expect(propsOf(list.labelled('BUTTON', more)).disabled).toBe(false)
    })

    test('keeps the rows and says why a page was refused, and offers no more', async () => {
        read.mockResolvedValue(createActionError('BAD PARAMETERS', 'Listen er stengt'))
        const list = await shown(<Mounted first={rows(1, 2)}><Loaded /></Mounted>)

        await list.press(more)
        expect(list.text()).toBe('[1][2]Listen er stengt')
        expect(list.all('P').map(line => propsOf(line).role)).toEqual(['alert'])
    })

    test('leaves out the rows whoever mounts the paging has rendered', async () => {
        const list = await shown(<Mounted first={rows(1, 2)} renderedPages={1}><Loaded /></Mounted>)

        await list.press(more)
        expect(list.text()).toBe(`[3][4]${more}`)
    })
})

describe('the emptyText of Paging.EndlessScroll', () => {
    const none = 'Ingen rader ennå.'
    const noMore = 'Ingen flere å laste inn'
    const list = <Mounted><Paging.EndlessScroll
        paging={RowPaging}
        renderer={row => `[${row.id}]`}
        emptyText={none}
    /></Mounted>

    test('is shown once the first page has come and is empty, in place of that there are no more', async () => {
        let answer: () => void = () => undefined
        read.mockImplementation(() => new Promise(resolve => {
            answer = () => resolve({ success: true, data: [] })
        }))
        const empty = await shown(list)
        expect(empty.text()).not.toContain(none)

        await act(() => Promise.resolve(answer()))
        expect(empty.text()).toBe(none)
    })

    test('is not shown after rows, also when the page after them is empty', async () => {
        stored = [1]
        const short = await shown(list)
        expect(short.text()).toContain(`[1]${noMore}`)
        expect(short.text()).not.toContain(none)

        stored = [1, 2]
        asked = []
        const full = await shown(list)
        expect(asked).toEqual([null, 2])
        expect(full.text()).toContain(`[1][2]${noMore}`)
        expect(full.text()).not.toContain(none)
    })

    test('is not shown when the list could not be read', async () => {
        read.mockResolvedValue(createActionError('BAD PARAMETERS', 'Listen er stengt'))
        const refused = await shown(list)
        expect(refused.text()).toBe('Listen er stengt')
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
    const ofAnother = <Mounted><Paging.EndlessScroll paging={OtherPaging} renderer={() => null} /></Mounted>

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
