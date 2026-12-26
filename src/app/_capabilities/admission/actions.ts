'use server'

import { makeAction } from '@/lib/capabilities/makeAction'
import { admissionOperations } from '@/services/admission/operations'

export const createAdmissionTrialAction = makeAction(admissionOperations.createTrial)
