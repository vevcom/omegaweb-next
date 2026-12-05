'use client'
import { revueSubGroupCapabilities } from '@/capabilities/groups/revueSubGroups/capabilities'
import { implementGroupMigrationSubmitters } from '@/components/Group/GroupMigrationSubmitters'

export const revueSubGroupMigrationSubmitters = implementGroupMigrationSubmitters(revueSubGroupCapabilities.migration)
