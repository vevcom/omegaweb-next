import {
    addManualGroupMembersAction,
    createManualGroupAction,
    destroyManualGroupAction,
    destroyManualGroupMembershipAction,
    migrateManualGroupAction,
    pensionManualGroupAction,
    removeManualGroupMembersAction,
    setManualGroupMemberAdminAction,
    setManualGroupMemberTitleAction,
    updateManualGroupAction,
} from './actions'
import { manualGroupContract } from '@/services/groups/manualGroups/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const manualGroupCapabilities = defineCapabilities(manualGroupContract, {
    create: createManualGroupAction,
    update: updateManualGroupAction,
    destroy: destroyManualGroupAction,
    members: {
        addMembers: addManualGroupMembersAction,
        removeMembers: removeManualGroupMembersAction,
        setMemberAdmin: setManualGroupMemberAdminAction,
        setMemberTitle: setManualGroupMemberTitleAction,
        destroyMembership: destroyManualGroupMembershipAction,
    },
    migration: {
        migrateGroup: migrateManualGroupAction,
        pension: pensionManualGroupAction,
    },
})
