'use client'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { MigrateGroupSubSubmitter } from '@/components/Group/MigrateGroup'
import { PensionGroupSubSubmitter } from '@/components/Group/PensionGroup'

export const CommitteeMigrateGroupSubmitter = MigrateGroupSubSubmitter.implement(
    committeeCapabilities.migration.migrateGroup,
)

export const CommitteePensionSubmitter = PensionGroupSubSubmitter.implement(committeeCapabilities.migration.pension)
