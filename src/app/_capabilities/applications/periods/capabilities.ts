import {
    createApplicationPeriodAction,
    destroyApplicationPeriodAction,
    readNumberOfApplicationsAction,
    removeAllApplicationTextsAction,
    updateApplicationPeriodAction,
} from './actions'
import { applicationPeriodContract } from '@/services/applications/periods/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const applicationPeriodCapabilities = defineCapabilities(applicationPeriodContract, {
    create: createApplicationPeriodAction,
    update: updateApplicationPeriodAction,
    removeAllApplicationTexts: removeAllApplicationTextsAction,
    destroy: destroyApplicationPeriodAction,
    readNumberOfApplications: readNumberOfApplicationsAction,
})
