import { manualGroupContract } from '@/services/groups/manualGroups/contract'
import { migrateManualGroupAction, pensionManualGroupAction } from '@/services/groups/manualGroups/actions'
import { defineCapabilities } from '@/services/serviceContract'

export const manualGroupCapabilities = defineCapabilities(manualGroupContract, {
    migration: {
        migrateGroup: migrateManualGroupAction,
        pension: pensionManualGroupAction,
    },
})
