import { bookingStatus } from './bookingStatus'
import { cabinBookingServerCapabilities } from '@/capabilities/cabin/booking/serverCapabilities'
import PageWrapper from '@/app/_components/PageWrapper/PageWrapper'
import SimpleTable from '@/app/_components/Table/SimpleTable'
import { serverPage } from '@/app/ServerPage'
import { displayDate } from '@/lib/dates/displayDate'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { appHref } from '@/lib/sites/href'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('cabin-booking', session)
        return cabinBookingServerCapabilities.readMany({})
    },
    metadata: () => ({ title: 'Hyttebookinger' }),
    render: ({ data: bookings }) => {
        const displayNames = bookings.map(booking => {
            if (booking.user) {
                return `${booking.user.firstname} ${booking.user.lastname}`
            }

            if (booking.guestUser) {
                return `${booking.guestUser.firstname} ${booking.guestUser.lastname}`
            }

            return 'Ukjent'
        })

        return (
            <PageWrapper>
                <SimpleTable
                    header={['Navn', 'Type', 'Start', 'Slutt', 'Status', 'Notater']}
                    body={bookings.map((booking, i) => [
                        displayNames[i],
                        booking.type,
                        displayDate(booking.start, false),
                        displayDate(booking.end, false),
                        bookingStatus(booking),
                        booking.notes ?? ''
                    ])}
                    emptyText="Ingen hyttebookinger ennå."
                    links={bookings.map(booking => appHref(`/admin/cabin-booking/${booking.id}`))}
                />
            </PageWrapper>
        )
    },
})

export default page
export { generateMetadata }
