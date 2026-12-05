'use client'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { implementGroupMigrationSubmitters } from '@/components/Group/GroupMigrationSubmitters'

export const committeeMigrationSubmitters = implementGroupMigrationSubmitters(committeeCapabilities.migration)
