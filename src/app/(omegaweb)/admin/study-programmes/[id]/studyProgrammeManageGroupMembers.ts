'use client'
import { studyProgrammeCapabilities } from '@/capabilities/groups/studyProgrammes/capabilities'
import { implementManageGroupMemberships } from '@/components/Group/ManageGroupMembers'

const studyProgrammeMemberManagement = implementManageGroupMemberships({ capabilities: studyProgrammeCapabilities.members })

export const StudyProgrammeManageGroupMembers = studyProgrammeMemberManagement.ManageGroupMembers
