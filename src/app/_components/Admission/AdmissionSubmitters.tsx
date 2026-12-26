'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { admissionCapabilities } from '@/capabilities/admission/capabilities'

export const CreateAdmissionTrialSubmitter = Submitter.fromCapability(
    { capability: admissionCapabilities.createTrial },
    ({ Field }) => <Field kind="hidden" name="userId" label="Bruker" />,
)
