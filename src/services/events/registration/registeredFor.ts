import '@ow-server-only'
import { or } from '@prisma/orm-postgres/orm-client'
import type { FieldsOf } from '@/prisma/types'

/** The registrations of an event, seated or waiting, for Prisma 8 as `registrationsOfEvent` is for Prisma 7. */
export const registeredForEvent = (eventId: number) => (
    { quota, waitingListVariant }: FieldsOf<'EventRegistration'>
) => or(
    quota.some(({ variant }) => variant.some({ eventId })),
    waitingListVariant.some({ eventId }),
)

/** The registrations of a variant, seated or waiting, for Prisma 8 as `registrationsOfVariant` is for Prisma 7. */
export const registeredForVariant = (variantId: number) => (
    { quota, waitingListVariantId }: FieldsOf<'EventRegistration'>
) => or(quota.some({ variantId }), waitingListVariantId.eq(variantId))
