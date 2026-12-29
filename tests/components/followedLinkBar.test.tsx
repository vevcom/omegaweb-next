import LanguageProvider from '@/contexts/Language'
import { DomainContext } from '@/lib/sites/context'
import { appHref } from '@/lib/sites/href'
import { describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type * as ReactModule from 'react'
import type { ComponentType, ReactNode } from 'react'

type LinkProps = { children?: ReactNode }

// The link is imported after the mocks, since an import at the top is run before them. A link's status is
// read inside the link alone, as Next's is, so a bar that stands beside its link never shows here either.
let mockPending = false
jest.mock('next/link', () => {
    const { createContext, useContext } = jest.requireActual<typeof ReactModule>('react')
    const actual = jest.requireActual<{ default: ComponentType<LinkProps> }>('next/link')
    const MockInsideLink = createContext(false)
    return {
        ...actual,
        __esModule: true,
        default: (props: LinkProps) => <MockInsideLink value><actual.default {...props} /></MockInsideLink>,
        useLinkStatus: () => {
            const insideLink = useContext(MockInsideLink)
            return { pending: mockPending && insideLink }
        },
    }
})
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => DomainContext.fromBrowser('localhost', '/'),
}))

// The server renderer takes no portal, and there is no document here.
const mockPortals: { node: ReactNode, container: unknown }[] = []
jest.mock('react-dom', () => ({
    ...jest.requireActual<object>('react-dom'),
    createPortal: (node: ReactNode, container: unknown) => {
        mockPortals.push({ node, container })
        return null
    },
}))
const body = 'the body'
Reflect.defineProperty(globalThis, 'document', { value: { body }, configurable: true })

const loading = import('@/components/SiteLink/SiteLink')

describe('the bar of a link', () => {
    test('is in the body while the link is followed, hidden from a screen reader, and the link is as it was', async () => {
        const still = await rendered('/events', { pending: false })
        const followed = await rendered('/events', { pending: true })

        expect(still.portals).toEqual([])
        expect(followed.portals).toHaveLength(1)
        expect(followed.portals[0].container).toBe(body)
        expect(renderToStaticMarkup(followed.portals[0].node)).toMatch(/^<div aria-hidden="true"[^>]*><\/div>$/)
        expect(still.link).toBe('<a class="link" href="/events">Lenke</a>')
        expect(followed.link).toBe(still.link)
    })
})

test('a link the browser follows, to an app-wide path, is the plain anchor it was', async () => {
    const { link } = await rendered('/api/sso/start', { pending: false })

    expect(link).toBe('<a href="/api/sso/start" class="link">Lenke</a>')
})

test.each(['/events', '/api/sso/start'])('a link to %s shows its texts in the language', async path => {
    const { default: SiteLink } = await loading
    const text = { nb: 'Lukk', en: 'Close' }
    const link = renderToStaticMarkup(
        <LanguageProvider language="en">
            <SiteLink href={appHref(path)} title={text} aria-label={text}>{text}</SiteLink>
        </LanguageProvider>
    )

    expect(link).toContain('title="Close" aria-label="Close"')
    expect(link).toContain('>Close</a>')
})

async function rendered(path: string, { pending }: { pending: boolean }) {
    const { default: SiteLink } = await loading
    mockPending = pending
    const link = renderToStaticMarkup(<SiteLink href={appHref(path)} className="link">Lenke</SiteLink>)
    return { link, portals: mockPortals.splice(0) }
}
