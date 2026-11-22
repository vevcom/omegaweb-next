import { eventSlotDataFieldSchemas, eventSlotParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { canSeeEvent, eventAdminLevel } from '@/services/events/auth'
import { eventKinds } from '@/services/events/kinds'
import { defineContract, defineSubContract } from '@/services/serviceContract'
import type { EventKind } from '@/prisma-generated-pn-types'

const variantId = eventSlotParamsFieldSchemas.pick({ variantId: true })

export const eventSlotContract = defineContract('eventSlots', {
    // Whether a slot is free tells no one who holds it.
    readOfVariant: {
        params: variantId,
        authorizer: canSeeEvent,
    },
    readBoard: {
        params: variantId,
        authorizer: eventAdminLevel,
    },
    // For the users of the event's company alone. Those administrating the event have `readBoard`.
    readCompanySchedule: {
        params: variantId,
        authorizer: Require.companyMember().custom<{ kind: EventKind }>(
            ({ kind }) => eventKinds[kind].companySeesSchedule,
            { errorMessage: 'Bedriften ser ikke timeplanen til et arrangement av denne typen.' },
        ),
    },
})

export const eventSlotInternalContract = defineSubContract('eventSlotsInternal', {
    saveSchedule: {
        params: variantId,
        data: eventSlotDataFieldSchemas.pick({ schedule: true, placing: true }),
    },
})
