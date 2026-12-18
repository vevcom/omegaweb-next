'use client'
import { Form } from '@/components/Form/Declared/Form'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'

export const {
    Submitter: CreateInterestGroupSubmitter,
    Field: CreateInterestGroupField,
    Allowed: CreateInterestGroupAllowed,
} = Form.Submitter({
    capability: interestGroupCapabilities.create,
})

export const {
    Submitter: UpdateInterestGroupSubmitter,
    Field: UpdateInterestGroupField,
    Editable: UpdateInterestGroupEditable,
} = Form.Submitter({
    capability: interestGroupCapabilities.update,
})

export const { Submitter: DestroyInterestGroupSubmitter } = Form.Submitter({
    capability: interestGroupCapabilities.destroy,
})
