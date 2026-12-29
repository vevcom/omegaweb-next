'use client'
import { texts } from './texts'
import { omegaMembershipGroupCapabilities } from '@/capabilities/groups/omegaMembershipGroups/capabilities'
import { Submitter } from '@/components/Submitter/Submitter'

export const UpdateOmegaMembershipLevelSubmitter = Submitter.fromCapability({
    capability: omegaMembershipGroupCapabilities.updateUserLevel,
})

export const UpdateOmegaMembershipOrderSubmitter = Submitter.fromCapability(
    { capability: omegaMembershipGroupCapabilities.updateUserOrder },
    ({ Field }) => <Field kind="number" name="order" label={texts.order} min={1} />,
)
