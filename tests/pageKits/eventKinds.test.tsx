import 'tests/app/siteRouter'
import { Session } from '@/auth/session/Session'
import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import { companyPresentationPages } from '@/app/(careers)/career/company-presentations/config'
import { speedInterviewPages } from '@/app/(careers)/career/speed-interviews/config'
import PopUpProvider from '@/contexts/PopUp'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { EventPages } from '@/pageKits/events/config'
import type { EventKind } from '@/prisma-generated-pn-types'

// The domain and the session are read from providers a page has, so they are given by mocks, and the
// components are imported after them.
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => ({ resolveHref: (path: string) => path }),
}))
const mockSession = Session.fromJsObject({ user: null, permissions: ['EVENT_ADMIN'], memberships: [] })
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockSession }),
}))
const loading = Promise.all([
    import('@/pageKits/events/components/EventListHeader'),
    import('@/components/Event/CreateEventForm'),
])
let EventListHeader: Awaited<typeof loading>[0]['default']
let CreateEventForm: Awaited<typeof loading>[1]['default']

beforeAll(async () => {
    const [header, form] = await loading
    EventListHeader = header.default
    CreateEventForm = form.default
})

describe('the kind filter of a list of events', () => {
    const linksWith = (pages: EventPages, kinds: EventKind[], archive = false) => {
        const markup = renderToStaticMarkup(
            <PopUpProvider>
                <EventListHeader
                    pages={{ ...pages, config: { ...pages.config, tagFilter: false } }}
                    filter={{ search: 'jul', kinds }}
                    eventTags={[]}
                    archive={archive}
                >
                    {null}
                </EventListHeader>
            </PopUpProvider>
        )
        return linksIn(markup)
    }

    test('adds a kind to those picked, takes away one that is, and keeps the rest of the filter', () => {
        expect(linksWith(omegaEventPages, ['ORDINARY'])).toEqual([
            '/events?search=jul',
            '/events?search=jul',
            '/events?event-kinds=ORDINARY%2CCOMPANY_PRESENTATION&search=jul',
            '/events?event-kinds=ORDINARY%2CSPEED_INTERVIEW&search=jul',
        ])
    })

    test('of the archive stays in the archive', () => {
        expect(linksWith(omegaEventPages, ['ORDINARY'], true)).toEqual([
            '/events/archive?search=jul',
            '/events/archive?search=jul',
            '/events/archive?event-kinds=ORDINARY%2CCOMPANY_PRESENTATION&search=jul',
            '/events/archive?event-kinds=ORDINARY%2CSPEED_INTERVIEW&search=jul',
        ])
    })

    test('is not there where the pages show one kind', () => {
        expect(linksWith(companyPresentationPages, [])).toEqual([])
    })
})

test('the header of a list shows the tags picked, each linking to the list without it', () => {
    const tag = { description: '', colorR: 0, colorG: 0, colorB: 0, createdAt: new Date(), updatedAt: new Date() }
    const markup = renderToStaticMarkup(<PopUpProvider>
        <EventListHeader
            pages={{ ...omegaEventPages, config: { ...omegaEventPages.config, tagFilter: false } }}
            filter={{ tagNames: ['kurs', 'fest'], kinds: ['ORDINARY'] }}
            eventTags={['kurs', 'fest', 'tur'].map((name, id) => ({ ...tag, id, name }))}
        >
            {null}
        </EventListHeader>
    </PopUpProvider>)

    expect(linksIn(markup).slice(-2)).toEqual([
        '/events?event-tags=fest&event-kinds=ORDINARY',
        '/events?event-tags=kurs&event-kinds=ORDINARY',
    ])
})

describe('the form that creates an event', () => {
    test.each([
        { pages: omegaEventPages, startsAt: 'Arrangement' },
        { pages: companyPresentationPages, startsAt: 'Bedriftspresentasjon' },
        { pages: speedInterviewPages, startsAt: 'Speedintervju' },
    ])('offers every kind and starts at that of the pages at $pages.mount.mount', ({ pages, startsAt }) => {
        const markup = renderToStaticMarkup(
            <CreateEventForm pages={pages} creatorId={null} committees={null} defaultHostCommitteeId={null} />
        )
        expect(Array.from(markup.matchAll(/<option[^>]*>([^<]*)</g), ([, name]) => name))
            .toEqual(['Arrangement', 'Bedriftspresentasjon', 'Speedintervju'])
        expect(/<option[^>]* selected=""[^>]*>([^<]*)</.exec(markup)?.[1]).toBe(startsAt)
    })
})

function linksIn(markup: string) {
    return Array.from(markup.matchAll(/href="([^"]*)"/g), ([, href]) => href.replaceAll('&amp;', '&'))
}
