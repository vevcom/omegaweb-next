import 'tests/app/siteRouter'
import { below, mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import { eventListLink } from '@/pageKits/events/links'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import type { ReactNode } from 'react'
import type { EventKind } from '@/prisma-generated-pn-types'

// The domain, the address and the router are read from providers a page has, so they are given by mocks, and the
// components are imported after them.
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => ({ path: '/events', resolveHref: (path: string) => path }),
}))
jest.mock('next/navigation', () => ({ usePathname: () => '/events', useSearchParams: () => null }))
jest.mock('next/link', () => ({
    __esModule: true,
    default: ({ children, ...props }: { children: ReactNode }) => <a {...props}>{children}</a>,
    useLinkStatus: () => ({ pending: false }),
}))
// The document here takes no portal, so an open pop-up is shown where it is placed.
jest.mock('react-dom', () => ({
    ...jest.requireActual<object>('react-dom'),
    createPortal: (node: ReactNode) => node,
}))
const loading = Promise.all([import('@/components/Event/EventKindFilter'), import('@/contexts/PopUp')])
let EventKindFilter: Awaited<typeof loading>[0]['default']
let PopUpProvider: Awaited<typeof loading>[1]['default']

beforeAll(async () => {
    const [filter, popUp] = await loading
    EventKindFilter = filter.default
    PopUpProvider = popUp.default
})

describe('the button of the kinds on a phone', () => {
    test('says what is picked, and opens the kinds with the picked one marked', async () => {
        const page = await pageOf(['SPEED_INTERVIEW'])
        expect(page.dialogs()).toHaveLength(0)

        await page.press('Type arrangement: Speedintervju')
        expect(page.dialogs()).toHaveLength(1)
        expect(page.linksInDialog().map(link => [link.text, link.picked])).toEqual([
            ['Alle', false],
            ['Arrangement', false],
            ['Bedriftspresentasjon', false],
            ['Speedintervju', true],
        ])
        await page.unmount()
    })

    test('closes the kinds once the list is narrowed to another pick, and says the new one', async () => {
        const page = await pageOf([])
        await page.press('Type arrangement: Alle typer')
        expect(page.linksInDialog().find(link => link.text === 'Arrangement')?.href).toBe('/events?event-kinds=ORDINARY')

        await page.showList(['ORDINARY'])
        expect(page.dialogs()).toHaveLength(0)
        await page.press('Type arrangement: Arrangement')
        expect(page.dialogs()).toHaveLength(1)
        await page.unmount()
    })

    test('closes the kinds when "Alle" is pressed while it is picked', async () => {
        const page = await pageOf([])
        await page.press('Type arrangement: Alle typer')

        const [everyKind] = page.linksInDialog()
        expect(everyKind.text).toBe('Alle')
        await page.press(everyKind.node)
        expect(page.dialogs()).toHaveLength(0)
        await page.unmount()
    })
})

async function pageOf(kinds: EventKind[]) {
    const filterOf = (picked: EventKind[]) => (
        <PopUpProvider>
            <EventKindFilter
                config={omegaEventPages}
                listHref={eventListLink(omegaEventPages, false)}
                filter={{ kinds: picked }}
            />
        </PopUpProvider>
    )
    const page = await mountedInFakeDocument(filterOf(kinds))
    const dialogs = () => page.all('DIV').filter(node => propsOf(node).role === 'dialog')
    return {
        ...page,
        dialogs,
        showList: (picked: EventKind[]) => page.render(filterOf(picked)),
        linksInDialog: () => dialogs().flatMap(below).filter(node => node.nodeName === 'A').map(link => ({
            node: link,
            text: textOf(link),
            href: propsOf(link).href,
            picked: propsOf(link)['aria-current'] === 'true',
        })),
    }
}
