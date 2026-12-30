import { cabinBookingServerCapabilities } from '@/capabilities/cabin/booking/serverCapabilities'
import PageWrapper from '@/app/_components/PageWrapper/PageWrapper'
import SimpleTable from '@/app/_components/Table/SimpleTable'
import { bookingStatus } from '@/app/(omegaweb)/admin/cabin-booking/bookingStatus'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { serverPage } from '@/app/ServerPage'
import { userRoutes } from '@/app/(omegaweb)/users/routes'
import { eventHomeRoutes } from '@/pageKits/events/routesOfEvent'
import { displayDate } from '@/lib/dates/displayDate'
import SiteLink from '@/components/SiteLink/SiteLink'
import React from 'react'

function trHelper(key: string, value: React.ReactNode) {
    return <tr>
        <th>{key}</th>
        <td>{value}</td>
    </tr>
}

const { page, generateMetadata } = serverPage({
    route: adminRoutes.cabinBookings.booking,
    operation: async ({ params }) =>
        cabinBookingServerCapabilities.read({
            params: { id: params.booking },
        }),
    metadata: () => ({ title: 'Booking' }),
    render: ({ data: booking }) => (
        <PageWrapper>
            <table>
                <tbody>
                    {trHelper('ID', booking.id)}
                    {trHelper('Status', bookingStatus(booking))}
                    {trHelper('Start', displayDate(booking.start, false))}
                    {trHelper('Slutt', displayDate(booking.end, false))}
                    {trHelper('Antall medlemmer', booking.numberOfMembers)}
                    {trHelper('Antall eksterne', booking.numberOfNonMembers)}
                    {trHelper('Interne notater', booking.notes)}
                    {trHelper('Notater fra leietaker', booking.tenantNotes)}
                    {trHelper('Type', booking.type)}
                    {booking.user &&
                        trHelper('Leietaker', <SiteLink
                            to={userRoutes.user(booking.user)}
                        >
                            {booking.user.firstname} {booking.user.lastname}
                        </SiteLink>)
                    }
                    {booking.event &&
                        trHelper('Arrangement', <SiteLink to={eventHomeRoutes(booking.event).event(booking.event)}>
                            {booking.event.name}
                        </SiteLink>)
                    }
                    {booking.guestUser && <>
                        { trHelper('Gjest', `${booking.guestUser.firstname} ${booking.guestUser.lastname}`) }
                        { trHelper('E-post', booking.guestUser.email) }
                        { trHelper('Telefonnummer', booking.guestUser.mobile) }
                    </>}
                </tbody>
            </table>

            <SimpleTable
                header={[
                    'Produkt',
                    'Antall'
                ]}
                emptyText="Ingen produkter i bookingen."
                body={booking.BookingProduct.map(product => [
                    product.product.name,
                    product.quantity
                ])}
            />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
