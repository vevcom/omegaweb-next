import '@ow-server-only'
import { eventContract } from './contract'
import { seenBy } from './seenBy'
import { requiredLinkedEventProblems } from './setupChecks'
import { eventSetupCheckedOf } from './setupDraft'
import { linkedEventOf, withLinkedFields } from './withShownFields'
import { withScheduleFields } from './slots/withScheduleFields'
import { missingOf } from '@/services/softCheck'
import { toMatrix } from '@/services/visibility/implement'
import { withRequirements } from '@/services/visibility/withRequirements'
import { linked } from '@/prisma/linked'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import type { EventViewer } from './types'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'

/**
 * What is missing in the event as it is saved before it can be published. A linked event it requires
 * a seat on that the viewer does not see is checked too, as one hidden, so that they say nothing of
 * it but that it is not ready.
 */
export async function publishProblemsOf(
    prisma: PrismaPossibleTransaction<false>,
    eventId: number,
    viewer: EventViewer | null | undefined,
): Promise<string[]> {
    const { Event } = prisma8Of(prisma).orm.public
    const row = await Event
        .whereUnique({ id: eventId })
        .select('requiresLinkedEventSeat', 'location', 'eventStart', 'eventEnd', 'canBeViewedBy')
        .include('visibilityAdmin', visibilityAdmin => visibilityAdmin.with(withRequirements))
        .include('ledgerAccount', account => account.select('id'))
        .include('linkedEvent', linkedEvent => linkedEvent.with(withLinkedFields))
        .include('variants', variants => variants
            .select(
                'name',
                'registrationType',
                'registrationStart',
                'registrationEnd',
                'takesPayment',
                'price',
                'paymentStart',
                'paymentEnd',
            )
            .include('slotSchedule', schedule => schedule.with(withScheduleFields))
            .include('quotas', quotas => quotas.select('places')))
        .firstOrThrow()
    const { visibilityAdmin, linkedEvent, requiresLinkedEventSeat, ...event } = linked('Event', row)
    const problems = missingOf(eventContract.setPublished.softCheck, eventSetupCheckedOf(event, toMatrix(visibilityAdmin)))
    if (!requiresLinkedEventSeat || !linkedEvent) return problems

    const hidden = !!viewer
        && !await Event.whereUnique({ id: linkedEvent.id }).select('id').where(seenBy(viewer)).first()
    return [...problems, ...requiredLinkedEventProblems({ ...linkedEventOf(linkedEvent), hidden })]
}
