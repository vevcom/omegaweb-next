import {
    approveEventDeregistrationAction,
    denyEventDeregistrationAction,
    denyEventDeregistrationWithMessageAction,
    requestEventDeregistrationAction,
} from './actions'
import { eventDeregistrationContract } from '@/services/events/deregistration/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const eventDeregistrationCapabilities = defineCapabilities(eventDeregistrationContract, {
    request: requestEventDeregistrationAction,
    approve: approveEventDeregistrationAction,
    denyWithMessage: denyEventDeregistrationWithMessageAction,
    deny: denyEventDeregistrationAction,
})
