'use client'
import { texts } from './texts'
import { Submitter } from '@/components/Submitter/Submitter'
import { groupMigrationContract } from '@/services/groups/subservice/contract'

export const MigrateGroupSubmitter = Submitter.fromContract(
    { entry: groupMigrationContract.migrateGroup },
    ({ Field }) => <Field kind="hidden" name="keep" label={texts.membersToKeep} />,
)

export const PensionGroupSubmitter = Submitter.fromContract(
    { entry: groupMigrationContract.pension },
    ({ Field }) => <Field kind="hidden" name="pensioned" label={texts.pensioned} />,
)
