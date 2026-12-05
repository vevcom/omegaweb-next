'use client'
import { studyProgrammeCapabilities } from '@/capabilities/groups/studyProgrammes/capabilities'
import { implementGroupMembershipSubmitters } from '@/components/Group/GroupMemberManagementSubmitters'

export const studyProgrammeMemberSubmitters = implementGroupMembershipSubmitters(studyProgrammeCapabilities.members)
