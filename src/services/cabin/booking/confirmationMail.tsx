import '@ow-server-only'
import { implementSystemMail } from '@/services/mail/send/implement'
import { CabinBookingConfirmationTemplate } from '@/lib/email/templates/cabinBookingConfirmation'
import { z } from 'zod'
import type { ConfirmedBooking } from './types'

/**
 * It follows from the booking itself, so it is a system mail and not a notification, which the booker could have
 * unsubscribed from.
 */
export const confirmationMail = implementSystemMail({
    about: z.object({
        recipient: z.object({ email: z.string(), firstname: z.string() }),
        booking: z.custom<ConfirmedBooking>(),
    }),
    compose: ({ recipient, booking }) => ({
        to: recipient.email,
        subject: 'Bekreftelse på hyttebooking',
        body: <CabinBookingConfirmationTemplate firstname={recipient.firstname} booking={booking} />,
    }),
})
