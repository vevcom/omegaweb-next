'use client'
import { omegaMembershipGroupCapabilities } from '@/capabilities/groups/omegaMembershipGroups/capabilities'
import { Form } from '@/components/Form/Declared/BoundForm'

export const UpdateOmegaMembershipLevelSubmitter = Form.Submitter({
    capability: omegaMembershipGroupCapabilities.updateUserLevel,
})

export const UpdateOmegaMembershipOrderSubmitter = Form.Submitter(
    { capability: omegaMembershipGroupCapabilities.updateUserOrder },
    ({ Field }) => <Field kind="number" name="order" label="Orden" min={1} />,
)
