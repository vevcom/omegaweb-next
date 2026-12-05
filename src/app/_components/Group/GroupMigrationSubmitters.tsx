'use client'
import { Form } from '@/components/Form/Declared/Form'
import { groupMigrationContract } from '@/services/groups/contract'
import type { ImplementedCapability } from '@/hooks/useCapability'
import type { Rule } from '@/services/serviceContract'

const MigrateGroupSubSubmitter = Form.NewSubSubmitter(
    { subContract: groupMigrationContract.migrateGroup },
    ({ Field }) => <Field kind="hidden" name="keep" label="Medlemmer som blir med videre" />,
)

const PensionGroupSubSubmitter = Form.NewSubSubmitter(
    { subContract: groupMigrationContract.pension },
    ({ Field }) => <Field kind="hidden" name="pensioned" label="Pensjonert" />,
)

/** The submitters of the migration of a group type whose groups are migrated one at a time, from its `migration`. */
export function implementGroupMigrationSubmitters<
    MigrateRule extends Rule,
    PensionRule extends Rule,
    ImplementationParams = never,
>(
    capabilities: {
        migrateGroup: ImplementedCapability<typeof groupMigrationContract.migrateGroup, MigrateRule, ImplementationParams>,
        pension: ImplementedCapability<typeof groupMigrationContract.pension, PensionRule, ImplementationParams>,
    },
): GroupMigrationSubmitters<MigrateRule, PensionRule, ImplementationParams> {
    const migrateGroup = MigrateGroupSubSubmitter.implement(capabilities.migrateGroup)
    const pension = PensionGroupSubSubmitter.implement(capabilities.pension)
    return { migrateGroup, pension }
}

export type GroupMigrationSubmitters<MigrateRule extends Rule, PensionRule extends Rule, ImplementationParams> = {
    migrateGroup: Form.ImplementedSubmitter<typeof groupMigrationContract.migrateGroup, MigrateRule, ImplementationParams>,
    pension: Form.ImplementedSubmitter<typeof groupMigrationContract.pension, PensionRule, ImplementationParams>,
}
