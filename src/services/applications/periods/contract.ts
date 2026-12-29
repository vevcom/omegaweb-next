import {
    applicationPeriodDataFieldSchemas,
    applicationPeriodParamsFieldSchemas,
    periodDatesInOrder,
    periodDatesMessage,
} from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

const period = applicationPeriodDataFieldSchemas.pick({
    name: true,
    startDate: true,
    endDate: true,
    endPriorityDate: true,
    participatingCommitteeIds: true
})

const periodName = applicationPeriodParamsFieldSchemas.pick({
    name: true,
})

export const applicationPeriodContract = defineContract('applicationPeriods', {
    readAll: {
        authorizer: Require.permission('APPLICATION_USE'),
    },
    read: {
        params: periodName,
        authorizer: Require.permission('APPLICATION_USE'),
    },
    readNumberOfApplications: {
        params: periodName,
        authorizer: Require.permission('APPLICATION_USE'),
    },
    readApplicationCounts: {
        params: periodName,
        authorizer: Require.permission('APPLICATION_ADMIN'),
    },
    create: {
        data: period.refine(periodDatesInOrder, periodDatesMessage),
        authorizer: Require.permission('APPLICATION_ADMIN'),
    },
    update: {
        params: periodName,
        data: period.partial().refine(periodDatesInOrder, periodDatesMessage),
        authorizer: Require.permission('APPLICATION_ADMIN'),
    },
    removeAllApplicationTexts: {
        params: periodName,
        authorizer: Require.permission('APPLICATION_ADMIN'),
    },
    destroy: {
        params: periodName,
        authorizer: Require.permission('APPLICATION_ADMIN'),
    },
})
