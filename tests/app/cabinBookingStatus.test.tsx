import './siteRouter'
import './requestHeaders'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { DomainContext } from '@/lib/sites/context'
import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'
import type { Prisma } from '@/prisma-generated-pn-types'

// The session and the domain are the test's. The pages are imported after the mocks.
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: {
        fromNextAuth: () => Promise.resolve(
            Session.fromJsObject({ user: null, permissions: ['CABIN_ADMIN'], memberships: [] })
        ),
    },
}))
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => DomainContext.fromBrowser('omega.ntnu.no', '/'),
}))
const loadingList = import('@/app/(omegaweb)/admin/cabin-booking/page')
const loadingBooking = import('@/app/(omegaweb)/admin/cabin-booking/[booking]/page')

const minute = 60 * 1000
const fromNow = (minutes: number) => new Date(Date.now() + minutes * minute)
const payment = (state: 'PENDING' | 'SUCCEEDED') => ({ create: { purpose: 'CABIN_BOOKING', state } } as const)

type State = Pick<Prisma.BookingCreateInput, 'transactionTimeout' | 'canceled' | 'ledgerTransactions'>

describe('the administrator\'s pages of the cabin bookings say of a booking', () => {
    test.each<[string, State, string]>([
        ['paid for', { ledgerTransactions: payment('SUCCEEDED') }, 'Betalt'],
        [
            'paid for, before the worker has cleared its window',
            { transactionTimeout: fromNow(-5), ledgerTransactions: payment('SUCCEEDED') },
            'Betalt',
        ],
        [
            'whose payment is under way',
            { transactionTimeout: fromNow(5), ledgerTransactions: payment('PENDING') },
            'Venter på betaling',
        ],
        ['never paid for', { transactionTimeout: fromNow(-5) }, 'Utløpt'],
        ['given up', { transactionTimeout: fromNow(5), canceled: new Date() }, 'Kansellert'],
        [
            'cancelled after it was paid for',
            { canceled: new Date(), ledgerTransactions: payment('SUCCEEDED') },
            'Kansellert',
        ],
        ['no payment was asked for', {}, 'Ingen betaling registrert'],
    ])('%s', async (name, state, status) => {
        const { id } = await prisma.booking.create({
            data: {
                type: 'CABIN',
                start: new Date('2030-01-01'),
                end: new Date('2030-01-02'),
                numberOfMembers: 0,
                numberOfNonMembers: 0,
                secret: name,
                ...state,
            },
        })
        const props = { params: Promise.resolve({ booking: `${id}` }), searchParams: Promise.resolve({}) }

        const list = markup(await (await loadingList).default(props))
        const row = list.split('<tr').find(part => part.includes(`/admin/cabin-booking/${id}"`))
        expect(row).toContain(`<td>${status}</td>`)
        expect(markup(await (await loadingBooking).default(props))).toContain(`<th>Status</th><td>${status}</td>`)
    })
})

function markup(rendered: ReactNode) {
    return renderToStaticMarkup(<PageTitleProvider>{rendered}</PageTitleProvider>)
}
