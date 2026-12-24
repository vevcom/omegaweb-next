'use server'
import { revueSubGroupOperations } from '@/services/groups/revueSubGroups/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const readRevueSubGroupAddableUsersAction = makeAction(revueSubGroupOperations.readAddableUsers)
export const addRevueSubGroupMembersAction = makeAction(revueSubGroupOperations.addMembers)
export const removeRevueSubGroupMembersAction = makeAction(revueSubGroupOperations.removeMembers)
export const setRevueSubGroupMemberAdminAction = makeAction(revueSubGroupOperations.setMemberAdmin)
export const setRevueSubGroupMemberTitleAction = makeAction(revueSubGroupOperations.setMemberTitle)
export const reorderRevueSubGroupMembersAction = makeAction(revueSubGroupOperations.reorderMembers)
export const destroyRevueSubGroupMembershipAction = makeAction(revueSubGroupOperations.destroyMembership)
export const migrateRevueSubGroupAction = makeAction(revueSubGroupOperations.migrateGroup)
export const pensionRevueSubGroupAction = makeAction(revueSubGroupOperations.pension)
