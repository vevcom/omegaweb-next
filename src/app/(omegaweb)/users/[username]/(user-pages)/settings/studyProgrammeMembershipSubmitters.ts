'use client'
import { studyProgrammeCapabilities } from '@/capabilities/groups/studyProgrammes/capabilities'
import {
    AddGroupMembersSubSubmitter,
    RemoveGroupMembersSubSubmitter,
} from '@/components/Group/groupMemberManagementSubSubmitters'

export const StudyProgrammeAddMembersSubmitter = AddGroupMembersSubSubmitter.implement(
    studyProgrammeCapabilities.members.addMembers,
)

export const StudyProgrammeRemoveMembersSubmitter = RemoveGroupMembersSubSubmitter.implement(
    studyProgrammeCapabilities.members.removeMembers,
)
