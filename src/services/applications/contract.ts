import { applicationDataFieldSchemas, applicationParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract, defineSubContract } from '@/services/serviceContract'

const userIdOrApplicationAdmin = Require.permission('APPLICATION_ADMIN').or().userId()
// Applying is for those who may take part in application periods at all, not for any logged-in user.
const applicantOrApplicationAdmin = Require.permission('APPLICATION_ADMIN').or().userId().permission('APPLICATION_USE')

const application = applicationParamsFieldSchemas.pick({
    userId: true,
    committeeParticipationId: true,
})

export const applicationContract = defineContract('applications', {
    readForUser: {
        params: applicationParamsFieldSchemas.pick({
            userId: true,
            periodId: true,
        }),
        authorizer: userIdOrApplicationAdmin,
    },
    create: {
        params: application,
        data: applicationDataFieldSchemas.pick({
            text: true,
        }),
        authorizer: applicantOrApplicationAdmin,
    },
    update: {
        params: application,
        data: applicationDataFieldSchemas.pick({
            text: true,
        }).partial().strict({ message: 'Siden er eldre enn tjenesten. Last inn siden på nytt og prøv igjen.' }),
        authorizer: applicantOrApplicationAdmin,
    },
    prioritize: {
        params: applicationParamsFieldSchemas.pick({
            userId: true,
            periodId: true,
        }),
        data: applicationDataFieldSchemas.pick({
            committeeParticipationIds: true,
        }),
        authorizer: applicantOrApplicationAdmin,
    },
    destroy: {
        params: application,
        authorizer: applicantOrApplicationAdmin,
    },
})

export const applicationInternalContract = defineSubContract('applicationsInternal', {
    forgetUser: { params: applicationParamsFieldSchemas.pick({ userId: true }) },
})
