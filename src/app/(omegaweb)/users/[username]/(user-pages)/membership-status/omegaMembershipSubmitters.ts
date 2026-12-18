'use client'
import { omegaMembershipGroupCapabilities } from '@/capabilities/groups/omegaMembershipGroups/capabilities'
import { Form } from '@/components/Form/Declared/Form'

export const { Submitter: UpdateOmegaMembershipLevelSubmitter } = Form.Submitter({
    capability: omegaMembershipGroupCapabilities.updateUserLevel,
})

export const {
    Submitter: UpdateOmegaMembershipOrderSubmitter,
    Field: UpdateOmegaMembershipOrderField,
} = Form.Submitter({ capability: omegaMembershipGroupCapabilities.updateUserOrder })
