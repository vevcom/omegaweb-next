import { AddGroupToLedgerAccountSubmitter } from './LedgerAccountSubmitters'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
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
        <Form.Form
            submitter={Submitter.bind(AddGroupToLedgerAccountSubmitter, {
                params: { ledgerAccountId },
                authorizerData: { accounts: [ownership] },
            })}
            // What is picked is taken from the first of those not added, which change once one is added.
            key={availableGroups.length}
            props={{ options: availableGroups.map(group => ({ value: group.id, label: group.name })) }}
            defaultValues={{ addGroupIds: [availableGroups[0].id] }}
            className="flex items-end gap-2 mt-2 w-auto!"
            submitText={texts.add}
            submitColor="neutral"
            refreshOnSuccess
        />
    )
}
