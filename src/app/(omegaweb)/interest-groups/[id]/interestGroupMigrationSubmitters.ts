'use client'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'
import { implementGroupMigrationSubmitters } from '@/components/Group/GroupMigrationSubmitters'

export const interestGroupMigrationSubmitters = implementGroupMigrationSubmitters(interestGroupCapabilities.migration)
