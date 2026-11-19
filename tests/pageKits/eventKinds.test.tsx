import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import { companyPresentationPages } from '@/app/(careers)/career/company-presentations/config'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { EventPagesConfig } from '@/pageKits/events/config'
import type { EventKind } from '@/prisma-generated-pn-types'

// The domain is read from a provider a page has, so it is given by a mock, and the filter is imported after it.
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => ({ resolveHref: (path: string) => path }),
}))
const loading = import('@/components/Event/EventKindFilter')
let EventKindFilter: Awaited<typeof loading>['default']

beforeAll(async () => {
    EventKindFilter = (await loading).default
})

describe('the kind filter of a list of events', () => {
    const linksWith = (config: EventPagesConfig, kinds: EventKind[], archive = false) => {
        const markup = renderToStaticMarkup(
            <EventKindFilter config={config} filter={{ search: 'jul', kinds }} archive={archive} />
        )
        return Array.from(markup.matchAll(/href="([^"]*)"/g), ([, href]) => href.replaceAll('&amp;', '&'))
    }

    test('adds a kind to those picked, takes away one that is, and keeps the rest of the filter', () => {
        expect(linksWith(omegaEventPages, ['ORDINARY'])).toEqual([
            '/events?search=jul',
            '/events?search=jul',
            '/events?event-kinds=ORDINARY%2CCOMPANY_PRESENTATION&search=jul',
        ])
    })

    test('of the archive stays in the archive', () => {
        expect(linksWith(omegaEventPages, ['ORDINARY'], true)).toEqual([
            '/events/archive?search=jul',
            '/events/archive?search=jul',
            '/events/archive?event-kinds=ORDINARY%2CCOMPANY_PRESENTATION&search=jul',
        ])
    })

    test('is not there where the pages show one kind', () => {
        expect(linksWith(companyPresentationPages, [])).toEqual([])
    })
})
