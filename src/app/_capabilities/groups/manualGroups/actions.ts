'use server'
import { manualGroupOperations } from '@/services/groups/manualGroups/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createManualGroupAction = makeAction(manualGroupOperations.create)
export const updateManualGroupAction = makeAction(manualGroupOperations.update)
export const destroyManualGroupAction = makeAction(manualGroupOperations.destroy)
export const migrateManualGroupAction = makeAction(manualGroupOperations.migrateGroup)
export const pensionManualGroupAction = makeAction(manualGroupOperations.pension)
export const addManualGroupMembersAction = makeAction(manualGroupOperations.addMembers)
export const removeManualGroupMembersAction = makeAction(manualGroupOperations.removeMembers)
export const setManualGroupMemberAdminAction = makeAction(manualGroupOperations.setMemberAdmin)
export const setManualGroupMemberTitleAction = makeAction(manualGroupOperations.setMemberTitle)
export const destroyManualGroupMembershipAction = makeAction(manualGroupOperations.destroyMembership)
