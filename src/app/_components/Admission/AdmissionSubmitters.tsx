'use client'
import { Form } from '@/components/Form/Declared/Form'
import { admissionCapabilities } from '@/capabilities/admission/capabilities'

export const CreateAdmissionTrialSubmitter = Form.Submitter(
    { capability: admissionCapabilities.createTrial },
    ({ Field }) => <Field kind="hidden" name="userId" label="Bruker" />,
)
