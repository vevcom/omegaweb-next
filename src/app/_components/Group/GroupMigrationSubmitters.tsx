'use client'
import { Form } from '@/components/Form/Declared/Form'
import { groupMigrationContract } from '@/services/groups/subservice/contract'

export const MigrateGroupSubSubmitter = Form.SubSubmitter(
    { subContract: groupMigrationContract.migrateGroup },
    ({ Field }) => <Field kind="hidden" name="keep" label="Medlemmer som blir med videre" />,
)

export const PensionGroupSubSubmitter = Form.SubSubmitter(
    { subContract: groupMigrationContract.pension },
    ({ Field }) => <Field kind="hidden" name="pensioned" label="Pensjonert" />,
)
