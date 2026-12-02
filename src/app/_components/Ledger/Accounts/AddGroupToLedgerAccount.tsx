import { UpdateLedgerAccountAsAdminField, UpdateLedgerAccountAsAdminSubmitter } from './ledgerAccountSubmitters'
import type { ExpandedGroup } from '@/services/groups/types'
import type { LedgerAccountOwnership } from '@/services/ledger/accounts/ownership'

type Props = {
    ledgerAccountId: number,
    ownership: LedgerAccountOwnership,
    availableGroups: ExpandedGroup[],
}

export default function AddGroupToLedgerAccount({ ledgerAccountId, ownership, availableGroups }: Props) {
    if (availableGroups.length === 0) return null

    return (
        <UpdateLedgerAccountAsAdminSubmitter
            // What is picked is taken from the first of those not added, which change once one is added.
            key={availableGroups.length}
            params={{ ledgerAccountId }}
            authorizerData={{ accounts: [ownership] }}
            defaultValues={{ addGroupIds: [availableGroups[0].id] }}
            className="flex items-end gap-2 mt-2 w-auto!"
            submitText="Legg til"
            submitColor="neutral"
            refreshOnSuccess
        >
            <UpdateLedgerAccountAsAdminField
                kind="oneGroup"
                name="addGroupIds"
                label="Gruppe"
                options={availableGroups.map(group => ({ value: group.id, label: group.name }))}
            />
        </UpdateLedgerAccountAsAdminSubmitter>
    )
}
