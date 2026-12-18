'use server'
import { manualGroupOperations } from '@/services/groups/manualGroups/operations'
import { makeAction } from '@/services/serverAction'

export const addManualGroupMembersAction = makeAction(manualGroupOperations.addMembers)
export const removeManualGroupMembersAction = makeAction(manualGroupOperations.removeMembers)
export const setManualGroupMemberAdminAction = makeAction(manualGroupOperations.setMemberAdmin)
export const setManualGroupMemberTitleAction = makeAction(manualGroupOperations.setMemberTitle)
export const destroyManualGroupMembershipAction = makeAction(manualGroupOperations.destroyMembership)
