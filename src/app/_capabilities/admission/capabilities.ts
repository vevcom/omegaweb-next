import { createAdmissionTrialAction } from './actions'
import { admissionContract } from '@/services/admission/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const admissionCapabilities = defineCapabilities(admissionContract, {
    createTrial: createAdmissionTrialAction,
})
