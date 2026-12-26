import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { applicationPeriodOperations } from '@/services/applications/periods/operations'
import { committeeOperations } from '@/services/groups/committees/operations'
import { afterAll, beforeAll, expect, jest, test } from '@jest/globals'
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

const periodName = 'period-committees-test'
const names = ['Aktivkom', 'Gammelkom', 'Glemtkom']

beforeAll(async () => {
    const committees = await Promise.all(names.map(name => committeeOperations.create.internalCall({
        data: { name, shortName: name.toLowerCase() },
    })))
    await applicationPeriodOperations.create.internalCall({
        data: {
            name: periodName,
            startDate: new Date('2026-08-20T12:00:00.000Z'),
            endDate: new Date('2026-09-03T12:00:00.000Z'),
            endPriorityDate: new Date('2026-09-04T12:00:00.000Z'),
            participatingCommitteeIds: [committees[1].id],
        },
    })
    await prisma.group.updateMany({
        where: { id: { in: [committees[1].groupId, committees[2].groupId] } },
        data: { pensioned: true },
    })
})

afterAll(async () => {
    await prisma.applicationPeriod.deleteMany({ where: { name: periodName } })
    await prisma.committee.deleteMany({ where: { name: { in: names } } })
})

test('a pensioned committee is offered to a period only where it takes part already, and is marked', async () => {
    const committees = await committeeOperations.readAll.internalCall({})
    const period = await applicationPeriodOperations.read.internalCall({ params: { name: periodName } })
    const participating = await applicationPeriodOperations.readApplicationCounts.internalCall({
        params: { name: periodName },
    })

    const created = await offered({ committees, closePopUpOnSuccess: 'period' })
    expect(created).toContain('Aktivkom')
    expect(created.filter(name => /gammelkom|glemtkom/i.test(name))).toEqual([])

    const updated = await offered({ committees, period, participating, closePopUpOnSuccess: 'period' })
    expect(updated).toContain('Aktivkom')
    expect(updated.filter(name => /gammelkom|glemtkom/i.test(name))).toEqual(['Gammelkom, pensjonert'])
})

/** The committees the form of a period has a box for. */
async function offered(props: Parameters<Awaited<typeof loading>['default']>[0]) {
    const { default: PeriodForm } = await loading
    const markup = renderToStaticMarkup(<PeriodForm {...props} />)
    return markup.split('<label').map(label => /type="checkbox"[^>]*>([^<]*)<\/label>/.exec(label)?.[1])
        .filter(name => name !== undefined)
}
