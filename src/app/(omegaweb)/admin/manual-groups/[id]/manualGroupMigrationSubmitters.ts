'use client'
import { manualGroupCapabilities } from '@/capabilities/groups/manualGroups/capabilities'
import { MigrateGroupSubSubmitter } from '@/components/Group/MigrateGroup'
import { PensionGroupSubSubmitter } from '@/components/Group/PensionGroup'

export const ManualGroupMigrateGroupSubmitter = MigrateGroupSubSubmitter.implement(
    manualGroupCapabilities.migration.migrateGroup,
)

export const ManualGroupPensionSubmitter = PensionGroupSubSubmitter.implement(manualGroupCapabilities.migration.pension)
