import { createAdministrators } from 'tests/eventSetup'
import { RenderCacheServerSession } from '@/auth/session/RenderCacheServerSession'
import { Session } from '@/auth/session/Session'
import { companySessionTokenOf } from '@/auth/nextAuth/sessionToken'
import { prisma } from '@/prisma-pn-client-instance'
import { omegaEventLinks } from '@/app/(omegaweb)/events/links'
import { companyPresentationLinks } from '@/app/(careers)/career/company-presentations/links'
import { DomainContext } from '@/lib/sites/context'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { eventOperations } from '@/services/events/operations'
import { expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { EventKind } from '@/prisma-generated-pn-types'

const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/career/companies')

// There is no request to read the domain from, and a card reads the domain and the session from providers a page has.
// The page is imported after the mocks.
jest.mock('../../src/app/domainContextOfRequest', () => ({ redirectToServingDomain: () => undefined }))
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => ({ loading: true }) }))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
const loading = import('@/app/(careers)/career/companies/[nameAndId]/page')

const DAY = 24 * 60 * 60 * 1000

test('the page of a company shows its own user every draft, marked and linked to on the site it is at home on', async () => {
    const company = await prisma.company.create({ data: { name: 'Kort AS', description: '' } })
    const { id } = await prisma.companyUser.create({
        data: {
            companyId: company.id,
            email: 'kort@example.com',
            firstname: 'Kari',
            lastname: 'Nordmann',
            credentials: { create: { passwordHash: 'not a hash anyone can match' } },
        },
    })
    const visibilityAdminRequirements = await createAdministrators('company-event-cards')
    const createEvent = async (name: string, kind: EventKind, startsIn: number) => {
        const eventStart = new Date(Date.now() + startsIn)
        return await eventOperations.create.internalCall({
            params: {},
            data: {
                kind,
                name,
                location: 'EL5',
                eventStart,
                eventEnd: new Date(eventStart.getTime() + 60 * 60 * 1000),
                companyId: company.id,
                visibilityAdminRequirements,
            },
        })
    }
    const ordinary = await createEvent('vanlig', 'ORDINARY', DAY)
    const earlier = await createEvent('tidligere', 'ORDINARY', -DAY)
    const presentation = await createEvent('presentasjon', 'COMPANY_PRESENTATION', DAY)
    const published = await createEvent('publisert', 'ORDINARY', DAY)
    await eventOperations.setPublished.internalCall({ params: { id: published.id }, data: { published: true } })

    jest.spyOn(RenderCacheServerSession, 'fromNextAuth')
        .mockResolvedValue(Session.fromToken(await companySessionTokenOf(id)))
    const { default: CompanyPage } = await loading
    const html = renderToStaticMarkup(<PageTitleProvider>{await CompanyPage({
        params: Promise.resolve({ nameAndId: `kort-as-${company.id}` }),
        searchParams: Promise.resolve({}),
    })}</PageTitleProvider>)

    const cards = html.split(/(?=<a [^>]*class="list-row")/).slice(1)
    expect(cards.map(card => [/href="([^"]*)"/.exec(card)?.[1], card.includes('Utkast')]).sort()).toEqual([
        [mockDomain.resolveHref(omegaEventLinks.event(ordinary)), true],
        [mockDomain.resolveHref(omegaEventLinks.event(earlier)), true],
        [mockDomain.resolveHref(omegaEventLinks.event(published)), false],
        [mockDomain.resolveHref(companyPresentationLinks.event(presentation)), true],
    ].sort())
})
