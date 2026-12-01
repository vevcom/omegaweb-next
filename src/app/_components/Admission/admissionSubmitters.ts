'use client'
import { Form } from '@/components/Form/Declared/Form'
import { admissionCapabilities } from '@/capabilities/admission/capabilities'

export const { Submitter: CreateAdmissionTrialSubmitter, Field: CreateAdmissionTrialField } = Form.Submitter({
    capability: admissionCapabilities.createTrial,
})
