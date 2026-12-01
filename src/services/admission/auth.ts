import { Require } from '@/auth/authorizer/Require'

const userIdOrAdmissionUse = Require.permission('ADMISSION_USE').or().userId()

export const admissionAuth = {
    // The one registering the trial, as `callerId`, is the session's user.
    createTrial: Require.user().permission('ADMISSION_USE').callerId(),
    readTrial: userIdOrAdmissionUse,
    userCompletedTrials: userIdOrAdmissionUse,
} as const
