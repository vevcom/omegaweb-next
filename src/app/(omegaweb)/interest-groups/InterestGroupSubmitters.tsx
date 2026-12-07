'use client'
import { Form } from '@/components/Form/Declared/BoundForm'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'

export const CreateInterestGroupSubmitter = Form.Submitter(
    { capability: interestGroupCapabilities.create },
    ({ Field }) => <Field kind="string" name="name" label="Navn" />,
)

export const UpdateInterestGroupSubmitter = Form.Submitter(
    { capability: interestGroupCapabilities.update },
    ({ Field }) => <Field kind="string" name="name" label="Navn" />,
)

export const DestroyInterestGroupSubmitter = Form.Submitter({ capability: interestGroupCapabilities.destroy })
