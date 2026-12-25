/**
 * @timezone UTC
 *
 * The pages are rendered on the server, which runs in UTC.
 */
import 'tests/app/siteRouter'
import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { DomainContext } from '@/lib/sites/context'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { careerJobAdPages } from '@/app/(careers)/career/job-ads/config'
import { jobAdOperations } from '@/services/careers/jobAds/operations'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import { prerender } from 'react-dom/static'
import type { ReactNode } from 'react'

const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/career/job-ads')
const mockSession = Session.fromJsObject({ user: null, permissions: ['JOBAD_USE', 'JOBAD_ADMIN'], memberships: [] })

// There is no request to read the domain and the session from, and no providers a page has. What is tested is
// imported after the mocks.
jest.mock('../../src/app/domainContextOfRequest', () => ({ redirectToServingDomain: () => undefined }))
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(mockSession) },
}))
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockSession }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
const loading = Promise.all([
    import('@/app/(careers)/career/job-ads/[nameAndId]/page'),
    import('@/components/JobAds/JobAd'),
    import('@/components/JobAds/JobAdSubmitters'),
    import('@/components/Form/Form'),
    import('@/components/Submitter/Submitter'),
    import('@/contexts/CompanySelection'),
])

const timeOfDay = /\d{1,2}[:.]\d{2}/

let companyId: number

beforeAll(async () => {
    companyId = (await prisma.company.create({ data: { name: 'Frist AS', description: '' } })).id
})

describe('a deadline on the tenth of July', () => {
    test.each([
        { name: 'as the form stores it', applicationDeadline: new Date('2026-07-10T00:00:00Z') },
        { name: 'stored with the time 00:30 in Oslo', applicationDeadline: new Date('2026-07-09T22:30:00Z') },
        { name: 'stored with the time 23:30 in Oslo', applicationDeadline: new Date('2026-07-10T21:30:00Z') },
    ])('$name is shown as the day alone, on the page and on the card', async ({ applicationDeadline }) => {
        const [{ default: JobAdPage }, { default: JobAd }] = await loading
        const { id } = await jobAdOperations.create.internalCall({
            data: {
                articleName: 'Fyrvokter',
                companyId,
                description: '',
                type: 'FULL_TIME',
                deadlineKind: 'DATE',
                applicationDeadline,
            },
        })

        const { prelude } = await prerender(<PageTitleProvider>{await JobAdPage({
            params: Promise.resolve({ nameAndId: `fyrvokter-${id}` }),
            searchParams: Promise.resolve({}),
        })}</PageTitleProvider>)
        expect(/Søknadsfrist<\/h3><p>(.*?)<\/p>/.exec(await new Response(prelude).text())?.[1]).toBe('10.07.2026')

        const jobAds = await jobAdOperations.readOfCompany.internalCall({ params: { companyId } })
        const card = renderToStaticMarkup(<>
            {jobAds.filter(jobAd => jobAd.id === id).map(jobAd => (
                <JobAd key={jobAd.id} jobAd={jobAd} mount={careerJobAdPages.mount} />
            ))}
        </>)
        expect(card).toContain('<b>10</b><span>jul</span>')
        expect(card.replace(/<[^>]*>/g, ' ')).not.toMatch(timeOfDay)
    })
})

test('the forms ask for the deadline and the last active day as days', async () => {
    const [, , { CreateJobAdSubmitter, UpdateJobAdSubmitter }, { Form }, { Submitter }, companySelection] = await loading
    const CompanySelectionProvider = companySelection.default
    const day = new Date('2026-07-10T00:00:00Z')
    const datesOf = (form: ReactNode) => renderToStaticMarkup(
        <CompanySelectionProvider company={null}>{form}</CompanySelectionProvider>
    ).match(/<input[^>]*type="date[^>]*>/g)?.map(input => /type="([^"]*)"/.exec(input)?.[1])

    for (const values of [
        { deadlineKind: 'DATE', applicationDeadline: day },
        { deadlineKind: 'ROLLING', lastActiveDay: day },
    ] as const) {
        expect(datesOf(<Form.Form submitter={CreateJobAdSubmitter} defaultValues={values} />)).toEqual(['date'])
        expect(datesOf(<Form.Form
            submitter={Submitter.bind(UpdateJobAdSubmitter, { params: { id: 1 } })}
            defaultValues={values}
            navigateWith={careerJobAdPages.mount}
        />)).toEqual(['date'])
    }
})
