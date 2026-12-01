import { revueSubGroupContract } from '@/services/groups/revueSubGroups/contract'
import {
    migrateRevueSubGroupAction,
    pensionRevueSubGroupAction,
    reorderRevueSubGroupMembersAction,
} from '@/services/groups/revueSubGroups/actions'
import { defineCapabilities } from '@/services/serviceContract'

export const revueSubGroupCapabilities = defineCapabilities(revueSubGroupContract, {
    reorderMembers: reorderRevueSubGroupMembersAction,
    migration: {
        migrateGroup: migrateRevueSubGroupAction,
        pension: pensionRevueSubGroupAction,
    },
})
