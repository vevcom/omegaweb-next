import {
    connectGroupToReadDetailsRoleAction,
    connectGroupToWriteNoticesRoleAction,
    disconnectGroupFromReadDetailsRoleAction,
    disconnectGroupFromWriteNoticesRoleAction,
} from './actions'
import { statusOidcRoleContract } from '@/services/status/oidcRoles/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const statusOidcRoleCapabilities = defineCapabilities(statusOidcRoleContract, {
    readDetails: {
        groups: {
            connectGroup: connectGroupToReadDetailsRoleAction,
            disconnectGroup: disconnectGroupFromReadDetailsRoleAction,
        },
    },
    writeNotices: {
        groups: {
            connectGroup: connectGroupToWriteNoticesRoleAction,
            disconnectGroup: disconnectGroupFromWriteNoticesRoleAction,
        },
    },
})
