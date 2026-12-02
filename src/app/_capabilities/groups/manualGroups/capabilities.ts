import {
    addManualGroupMembersAction,
    destroyManualGroupMembershipAction,
    removeManualGroupMembersAction,
    setManualGroupMemberAdminAction,
    setManualGroupMemberTitleAction,
} from './actions'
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
