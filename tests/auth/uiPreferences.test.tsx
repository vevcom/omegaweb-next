import 'tests/app/siteRouter'
import { mockBrowser } from 'tests/app/requestHeaders'
import { serverLayout, serverPage } from '@/app/ServerPage'
import { RenderCacheServerSession } from '@/auth/session/RenderCacheServerSession'
import { ServerSession } from '@/auth/session/ServerSession'
import LanguageSwitcher from '@/components/LanguageSwitcher/LanguageSwitcher'
import { usePickText } from '#pickText'
import LanguageProvider from '@/contexts/Language'
import { keepInCookie } from '@/lib/keepInCookie'
import { languageCookie } from '@/lib/languages'
import { prisma } from '@/prisma-pn-client-instance'
import { userPrivateSelection } from '@/services/users/constants'
import { beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { LanguageText, PickText } from '@/lib/languages'
import type { UserFiltered } from '@/services/users/types'
import type { Session as NextAuthSession } from 'next-auth'
import type { Metadata } from 'next'

const companyUser = {
    id: 1,
    email: 'kari@example.com',
    firstname: 'Kari',
    lastname: 'Nordmann',
    admin: false,
    company: { id: 1, name: 'Bedrift AS' },
}
let user: UserFiltered
let nextAuthSession: NextAuthSession | null

beforeAll(async () => {
    user = await prisma.user.create({
        data: {
            username: 'ola',
            firstname: 'Ola',
            lastname: 'Nordmann',
            email: 'ola@example.com',
            theme: 'LUXURY',
            language: 'nn',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
        select: userPrivateSelection,
    })
})

beforeEach(() => {
    nextAuthSession = null
    jest.spyOn(ServerSession, 'nextAuthSession').mockImplementation(() => Promise.resolve(nextAuthSession))
    mockBrowser.language = 'en'
})

describe('the ui preferences of a session', () => {
    test('are the user\'s own while they are signed in, and the cookie\'s before and after', async () => {
        const ofVisitor = { theme: 'STANDARD', language: 'en' }

        expect(await preferencesInRequest()).toEqual(ofVisitor)
        nextAuthSession = nextAuthSessionOf({ user })
        expect(await preferencesInRequest()).toEqual({ theme: 'LUXURY', language: 'nn' })
        nextAuthSession = null
        expect(await preferencesInRequest()).toEqual(ofVisitor)
    })

    test('are the cookie\'s for a company user', async () => {
        nextAuthSession = nextAuthSessionOf({ companyUser })
        expect(await preferencesInRequest()).toEqual({ theme: 'STANDARD', language: 'en' })
    })

    test.each([undefined, '', 'da', 'NB', '__proto__', '<script>'])(
        'are in bokmål where the cookie holds %j, also for a browser that asks for another language',
        async cookie => {
            mockBrowser.language = cookie
            expect(await preferencesInRequest()).toEqual({ theme: 'STANDARD', language: 'nb' })
        }
    )

    test('have the cookie\'s language, or bokmål, for a user who never chose and for an older token', async () => {
        const older = { ...user }
        Reflect.deleteProperty(older, 'language')

        for (const neverChose of [{ ...user, language: null }, older]) {
            nextAuthSession = nextAuthSessionOf({ user: neverChose })
            mockBrowser.language = 'en'
            expect(await preferencesInRequest()).toEqual({ theme: 'LUXURY', language: 'en' })
            mockBrowser.language = undefined
            expect(await preferencesInRequest()).toEqual({ theme: 'LUXURY', language: 'nb' })
        }
    })
})

describe('a page and a layout', () => {
    const text = { nb: 'Lagre', nn: 'Lagre det', en: 'Save' }
    const ClientText = () => usePickText()(text)
    const render = ({ pickText }: { pickText: PickText }) => <>{pickText(text)}, <ClientText /></>
    const { page } = serverPage({ operation: () => null, render })
    const layout = serverLayout({ operation: () => null, render })

    test('are in the language of the reader throughout, also under a layout rendered before it was chosen', async () => {
        const params = Promise.resolve({})
        const shown = async () => [
            await page({ params, searchParams: Promise.resolve({}) }),
            await layout({ params, children: null }),
        ].map(element => renderToStaticMarkup(<LanguageProvider language="nb">{element}</LanguageProvider>))

        expect(await shown()).toEqual(['Save, Save', 'Save, Save'])
        nextAuthSession = nextAuthSessionOf({ user: { ...user, acceptedTerms: new Date() } })
        expect(await shown()).toEqual(['Lagre det, Lagre det', 'Lagre det, Lagre det'])
    })

    test('is named in the language of the reader, and by its layout where it has no title', async () => {
        const props = { params: Promise.resolve({}), searchParams: Promise.resolve({}) }
        const metadataOf = (metadata: Metadata | { title: LanguageText | { absolute: LanguageText } }) =>
            serverPage({ operation: () => null, metadata: () => metadata, render: () => null }).generateMetadata(props)

        expect(await metadataOf({ title: text })).toEqual({ title: 'Save' })
        expect(await metadataOf({ title: { absolute: text } })).toEqual({ title: { absolute: 'Save' } })
        expect(await metadataOf({ title: { absolute: 'Omega' } })).toEqual({ title: { absolute: 'Omega' } })
        expect(Object.keys(await metadataOf({ description: 'Om siden' }))).toEqual(['description'])
    })
})

describe('the choice of a visitor', () => {
    test('is offered in the language it is in, and kept where the server reads it', async () => {
        const switcher = renderToStaticMarkup(
            <LanguageProvider language="en"><LanguageSwitcher className="" /></LanguageProvider>
        )
        expect(switcher).toContain('aria-label="Language"')
        expect(switcher).toMatch(/<option value="en"[^>]* selected=""/)

        const written = { cookie: '' }
        Object.assign(globalThis, { document: written })
        keepInCookie(languageCookie, 'nn')
        Reflect.deleteProperty(globalThis, 'document')
        expect(written.cookie).toMatch(/^language=nn; path=\/; max-age=31536000;/)
        const [, value] = written.cookie.split(';')[0].split('=')
        mockBrowser.language = value
        expect(await preferencesInRequest()).toMatchObject({ language: 'nn' })
    })
})

async function preferencesInRequest() {
    return (await RenderCacheServerSession.fromNextAuth()).uiPreferences
}

function nextAuthSessionOf(owner: Partial<Pick<NextAuthSession, 'user' | 'companyUser'>>): NextAuthSession {
    return { expires: '2100-01-01T00:00:00.000Z', user: null, companyUser: null, permissions: [], memberships: [], ...owner }
}
