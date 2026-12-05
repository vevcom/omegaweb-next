'use client'
import { Form } from '@/components/Form/Declared/Form'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'

export const CreateInterestGroupSubmitter = Form.NewSubmitter(
    { capability: interestGroupCapabilities.create },
    ({ Field }) => <Field kind="string" name="name" label="Navn" />,
)

export const UpdateInterestGroupSubmitter = Form.NewSubmitter(
    { capability: interestGroupCapabilities.update },
    ({ Field }) => <Field kind="string" name="name" label="Navn" />,
)

export const DestroyInterestGroupSubmitter = Form.NewSubmitter({ capability: interestGroupCapabilities.destroy })
