'use client'
import { Form } from '@/components/Form/Declared/BoundForm'
import { admissionCapabilities } from '@/capabilities/admission/capabilities'

export const CreateAdmissionTrialSubmitter = Form.Submitter(
    { capability: admissionCapabilities.createTrial },
    ({ Field }) => <Field kind="hidden" name="userId" label="Bruker" />,
)
