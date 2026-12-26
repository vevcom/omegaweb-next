'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'

export const CreateInterestGroupSubmitter = Submitter.fromCapability(
    { capability: interestGroupCapabilities.create },
    ({ Field }) => <Field kind="string" name="name" label="Navn" />,
)

export const UpdateInterestGroupSubmitter = Submitter.fromCapability(
    { capability: interestGroupCapabilities.update },
    ({ Field }) => <Field kind="string" name="name" label="Navn" />,
)

export const DestroyInterestGroupSubmitter = Submitter.fromCapability({ capability: interestGroupCapabilities.destroy })
