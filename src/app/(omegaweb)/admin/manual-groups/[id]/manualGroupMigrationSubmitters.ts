'use client'
import { manualGroupCapabilities } from '@/capabilities/groups/manualGroups/capabilities'
import { implementGroupMigrationSubmitters } from '@/components/Group/GroupMigrationSubmitters'

export const manualGroupMigrationSubmitters = implementGroupMigrationSubmitters(manualGroupCapabilities.migration)
