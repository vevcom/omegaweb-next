'use server'
import { makeAction } from '@/lib/capabilities/makeAction'
import { eventDeregistrationOperations } from '@/services/events/deregistration/operations'

export const requestEventDeregistrationAction = makeAction(eventDeregistrationOperations.request)
export const approveEventDeregistrationAction = makeAction(eventDeregistrationOperations.approve)
export const denyEventDeregistrationWithMessageAction = makeAction(eventDeregistrationOperations.denyWithMessage)
export const denyEventDeregistrationAction = makeAction(eventDeregistrationOperations.deny)
