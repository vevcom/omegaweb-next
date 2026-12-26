'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { eventDeregistrationCapabilities } from '@/capabilities/events/deregistration/capabilities'

export const RequestDeregistrationSubmitter = Submitter.fromCapability(
    { capability: eventDeregistrationCapabilities.request },
    ({ Field }) => <Field kind="string" name="reason" label="Grunn (valgfritt)" />,
)

export const ApproveDeregistrationSubmitter = Submitter.fromCapability({
    capability: eventDeregistrationCapabilities.approve,
})

export const DenyDeregistrationSubmitter = Submitter.fromCapability({
    capability: eventDeregistrationCapabilities.deny,
})
