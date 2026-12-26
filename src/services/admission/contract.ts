import { admissionDataFieldSchemas, admissionParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

const userIdOrAdmissionUse = Require.permission('ADMISSION_USE').or().userId()

const userId = admissionParamsFieldSchemas.pick({
    userId: true,
})

export const admissionContract = defineContract('admission', {
    readTrial: {
        params: userId,
        authorizer: userIdOrAdmissionUse,
    },
    userCompletedTrials: {
        params: userId,
        authorizer: userIdOrAdmissionUse,
    },
    createTrial: {
        params: admissionParamsFieldSchemas.pick({
            admission: true,
            registeredById: true,
        }),
        data: admissionDataFieldSchemas.pick({
            userId: true,
        }),
        // The one registering the trial, as `callerId`, is the session's user.
        authorizer: Require.user().permission('ADMISSION_USE').callerId(),
    },
})
