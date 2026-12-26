'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { eventDeregistrationCapabilities } from '@/capabilities/events/deregistration/capabilities'
import { displayDots } from '@/services/dots/display'
import { eventDotRules } from '@/services/events/dotRules'

const dotOptions = Array.from({ length: eventDotRules.mostAtOnce + 1 }, (_, dots) => ({
    value: dots,
    label: displayDots(dots),
}))

export const RequestDeregistrationSubmitter = Submitter.fromCapability(
    { capability: eventDeregistrationCapabilities.request },
    ({ Field }) => <Field kind="string" name="reason" label="Grunn (valgfritt)" />,
)

export const ApproveDeregistrationSubmitter = Submitter.fromCapability(
    { capability: eventDeregistrationCapabilities.approve },
    ({ Field }) => <Field kind="select" name="dots" label="Prikker for avmeldingen" options={dotOptions} />,
)

export const DenyDeregistrationSubmitter = Submitter.fromCapability({
    capability: eventDeregistrationCapabilities.deny,
})
