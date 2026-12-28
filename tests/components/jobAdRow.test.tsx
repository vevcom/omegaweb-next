import { prisma } from '@/prisma-pn-client-instance'
import { careerJobAdPages } from '@/app/(careers)/career/job-ads/config'
import { DomainContext } from '@/lib/sites/context'
import { jobAdOperations } from '@/services/careers/jobAds/operations'
import { expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'

const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/career/job-ads')

// A row reads the domain and the session from providers a page has. It is imported after the mocks.
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => ({ loading: true }) }))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
const loading = import('@/components/JobAds/JobAd')

const inactive = { applicationDeadline: new Date('2020-01-01T00:00:00Z') }

test('a row says on one line, for a phone, that the ad is inactive and the place', async () => {
    const details = await detailsOfRows({
        'med sted': { location: 'Trondheim' },
        'uten sted': {},
        'inaktiv med sted': { location: 'Utsira', ...inactive },
        'inaktiv uten sted': inactive,
    })
    expect(details).toEqual({
        'med sted': 'Trondheim',
        'uten sted': undefined,
        'inaktiv med sted': 'Inaktiv Utsira',
        'inaktiv uten sted': 'Inaktiv',
    })
})

type Setup = { location?: string, applicationDeadline?: Date }

/** What the line for a phone says in the row of each job ad, undefined for a row without one. */
async function detailsOfRows(setups: Record<string, Setup>) {
    const { id: companyId } = await prisma.company.create({ data: { name: 'Rad AS', description: '' } })
    for (const [articleName, { location, applicationDeadline }] of Object.entries(setups)) {
        await jobAdOperations.create.internalCall({
            data: {
                articleName,
                companyId,
                description: '',
                type: 'FULL_TIME',
                location,
                deadlineKind: 'DATE',
                applicationDeadline: applicationDeadline ?? new Date('2100-01-01T00:00:00Z'),
            },
        })
    }

    const { default: JobAd } = await loading
    const jobAds = await jobAdOperations.readOfCompany.internalCall({ params: { companyId } })
    return Object.fromEntries(jobAds.map(jobAd => {
        const html = renderToStaticMarkup(<JobAd jobAd={jobAd} mount={careerJobAdPages.mount} />)
        const line = /<p class="list-row-details">(.*?)<\/p>/.exec(html)?.[1]
        return [jobAd.articleName, line?.replace(/<[^>]*>/g, '').trim()]
    }))
}
