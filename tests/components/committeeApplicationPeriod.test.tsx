import { expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'

// The link reads the domain and the router from providers a page has. The row is imported after the mock, since
// an import at the top is run before it.
jest.mock('../../src/app/_components/SiteLink/SiteLink', () => ({
    __esModule: true,
    default: ({ to, children }: { to: { href: string }, children: ReactNode }) => <a href={to.href}>{children}</a>,
}))
const loading = import('@/app/(omegaweb)/committees/[shortName]/application-periods/PeriodSection')

test('a committee\'s application period is listed by its name, which opens it, with its dates in Oslo time', async () => {
    const { PeriodSection } = await loading
    const markup = renderToStaticMarkup(<table><tbody><PeriodSection
        shortName="harcom"
        period={{
            participationId: 1,
            applicationCount: 7,
            name: 'Høstopptaket',
            startDate: new Date('2026-08-20T12:00:00.000Z'),
            endDate: new Date('2026-09-03T21:59:00.000Z'),
            endPriorityDate: new Date('2026-09-04T10:00:00.000Z'),
            isOpen: false,
        }}
    /></tbody></table>)
    const cells = markup.split('<td').slice(1).map(cell => cell.slice(cell.indexOf('>') + 1, cell.indexOf('</td>')))

    expect(cells).toEqual([
        '<a href="/committees/harcom/application-periods/1">Høstopptaket</a>',
        '20.08.2026, 14:00:00',
        '03.09.2026, 23:59:00',
        '04.09.2026, 12:00:00',
        '7',
    ])
})
