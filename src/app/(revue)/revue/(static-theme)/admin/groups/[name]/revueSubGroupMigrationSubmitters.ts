'use client'
import { revueSubGroupCapabilities } from '@/capabilities/groups/revueSubGroups/capabilities'
import { MigrateGroupSubSubmitter } from '@/components/Group/MigrateGroup'
import { PensionGroupSubSubmitter } from '@/components/Group/PensionGroup'

export const RevueSubGroupMigrateGroupSubmitter = MigrateGroupSubSubmitter.implement(
    revueSubGroupCapabilities.migration.migrateGroup,
)

export const RevueSubGroupPensionSubmitter = PensionGroupSubSubmitter.implement(revueSubGroupCapabilities.migration.pension)
