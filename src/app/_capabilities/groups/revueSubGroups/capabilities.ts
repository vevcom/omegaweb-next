import {
    addRevueSubGroupMembersAction,
    destroyRevueSubGroupMembershipAction,
    migrateRevueSubGroupAction,
    pensionRevueSubGroupAction,
    readRevueSubGroupAddableUsersAction,
    removeRevueSubGroupMembersAction,
    reorderRevueSubGroupMembersAction,
    setRevueSubGroupMemberAdminAction,
    setRevueSubGroupMemberTitleAction,
} from './actions'
import { revueSubGroupContract } from '@/services/groups/revueSubGroups/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const revueSubGroupCapabilities = defineCapabilities(revueSubGroupContract, {
    members: {
        addMembers: addRevueSubGroupMembersAction,
        removeMembers: removeRevueSubGroupMembersAction,
        setMemberAdmin: setRevueSubGroupMemberAdminAction,
        setMemberTitle: setRevueSubGroupMemberTitleAction,
        destroyMembership: destroyRevueSubGroupMembershipAction,
    },
    readAddableUsers: readRevueSubGroupAddableUsersAction,
    reorderMembers: reorderRevueSubGroupMembersAction,
    migration: {
        migrateGroup: migrateRevueSubGroupAction,
        pension: pensionRevueSubGroupAction,
    },
})
