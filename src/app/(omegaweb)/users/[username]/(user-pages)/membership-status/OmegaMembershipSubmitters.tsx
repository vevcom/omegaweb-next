'use client'
import { omegaMembershipGroupCapabilities } from '@/capabilities/groups/omegaMembershipGroups/capabilities'
import { Form } from '@/components/Form/Declared/Form'

export const UpdateOmegaMembershipLevelSubmitter = Form.NewSubmitter({
    capability: omegaMembershipGroupCapabilities.updateUserLevel,
})

export const UpdateOmegaMembershipOrderSubmitter = Form.NewSubmitter(
    { capability: omegaMembershipGroupCapabilities.updateUserOrder },
    ({ Field }) => <Field kind="number" name="order" label="Orden" min={1} />,
)
