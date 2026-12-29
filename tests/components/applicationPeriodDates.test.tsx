import { Session } from '@/auth/session/Session'
import { applicationPeriodDataFieldSchemas } from '@/services/applications/periods/schemas'
import { expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'

// The session and the router are read from providers a page has. The form is imported after the mocks, since an
// import at the top is run before them.
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({
        loading: false,
        session: Session.fromJsObject({ user: null, permissions: ['APPLICATION_ADMIN'], memberships: [] }),
    }),
}))
jest.mock('../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => ({}) }))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
const loading = import('@/app/(omegaweb)/applications/CreateUpdateApplicationPeriodForm')

// An update takes a date left out as no change, so one emptied is told from it only by a field that is required.
test('each date of an application period is required when the period is changed', async () => {
    const { default: PeriodForm } = await loading
    const at = new Date('2026-08-20T12:00:00.000Z')
    const markup = renderToStaticMarkup(<PeriodForm
        committees={[]}
        closePopUpOnSuccess="period"
        participating={[]}
        period={{
            id: 1,
            name: 'Høst',
            startDate: at,
            endDate: at,
            endPriorityDate: at,
            committeesParticipating: [],
        }}
    />)
    const dates = markup.match(/<input[^>]*type="datetime-local"[^>]*>/g) ?? []

    expect(dates).toHaveLength(3)
    dates.forEach(date => expect(date).toContain('required=""'))
})

test('a date of an application period that was emptied is refused by its name', () => {
    const emptied = new Date(NaN)
    const parsed = applicationPeriodDataFieldSchemas.partial().safeParse({
        startDate: emptied,
        endDate: emptied,
        endPriorityDate: emptied,
    })

    expect(parsed.error?.flatten().fieldErrors).toEqual({
        startDate: ['Start er ugyldig'],
        endDate: ['Siste frist for søknader er ugyldig'],
        endPriorityDate: ['Siste frist for prioritering er ugyldig'],
    })
})
