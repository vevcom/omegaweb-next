import type { AnsweredRegistration } from './answerMail'
import type { eventDeregistrationDataFieldSchemas } from './schemas'
import type { Slot } from '@/services/events/slots/types'
import type { z } from 'zod'

/** A registrant with a place asking to be deregistered, as those who answer it are shown it. */
export type OpenDeregistration = AnsweredRegistration & {
    id: number,
    name: string,
    reason: string | null,
    requestedAt: Date,
    /** What the user was told it is likely to cost them as they asked, 0 for none. Null when that was not stored. */
    suggestedDots: number | null,
    slot: Slot | null,
    takesPayment: boolean,
}

/** What an administrator chose to mail with an answer, see `message` of the schemas. */
export type AnswerMessage = z.infer<typeof eventDeregistrationDataFieldSchemas>['message']
