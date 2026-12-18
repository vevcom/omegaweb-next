'use client'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'
import { MigrateGroupSubSubmitter } from '@/components/Group/MigrateGroup'
import { PensionGroupSubSubmitter } from '@/components/Group/PensionGroup'

export const InterestGroupMigrateGroupSubmitter = MigrateGroupSubSubmitter.implement(
    interestGroupCapabilities.migration.migrateGroup,
)

export const InterestGroupPensionSubmitter = PensionGroupSubSubmitter.implement(interestGroupCapabilities.migration.pension)
