import { manualGroupContract } from '@/services/groups/manualGroups/contract'
import {
    createManualGroupAction,
    destroyManualGroupAction,
    migrateManualGroupAction,
    pensionManualGroupAction,
    updateManualGroupAction,
} from '@/services/groups/manualGroups/actions'
import { defineCapabilities } from '@/services/serviceContract'

export const manualGroupCapabilities = defineCapabilities(manualGroupContract, {
    create: createManualGroupAction,
    update: updateManualGroupAction,
    destroy: destroyManualGroupAction,
    migration: {
        migrateGroup: migrateManualGroupAction,
        pension: pensionManualGroupAction,
    },
})
