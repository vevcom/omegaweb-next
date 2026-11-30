import { revueSubGroupContract } from '@/services/groups/revueSubGroups/contract'
import { migrateRevueSubGroupAction, pensionRevueSubGroupAction } from '@/services/groups/revueSubGroups/actions'
import { defineCapabilities } from '@/services/serviceContract'

export const revueSubGroupCapabilities = defineCapabilities(revueSubGroupContract, {
    migration: {
        migrateGroup: migrateRevueSubGroupAction,
        pension: pensionRevueSubGroupAction,
    },
})
