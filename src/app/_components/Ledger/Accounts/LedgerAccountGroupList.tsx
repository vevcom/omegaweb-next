import { RemoveGroupFromLedgerAccountSubmitter } from './LedgerAccountSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import SimpleTable from '@/components/Table/SimpleTable'
import type { ExpandedGroup } from '@/services/groups/types'
import type { LedgerAccountOwnership } from '@/services/ledger/accounts/ownership'

type Props = {
    ledgerAccountId: number,
    ownership: LedgerAccountOwnership,
    groups: ExpandedGroup[],
    /** Whether the viewer may take a group off the account, which has a column of its own. */
    canRemove: boolean,
}

export default function LedgerAccountGroupList({ ledgerAccountId, ownership, groups, canRemove }: Props) {
    if (groups.length === 0) return <p><em>Denne kontoen er ikke knyttet til noen grupper.</em></p>

    return <SimpleTable
        header={ledgerAccountGroupsHeader(canRemove)}
        body={groups.map(group => (canRemove ? [
            group.name,
            <Form.Form
                key={group.id}
                submitter={Submitter.bind(RemoveGroupFromLedgerAccountSubmitter, {
                    params: { ledgerAccountId },
                    authorizerData: { accounts: [ownership] },
                })}
                props={{ groupName: group.name }}
                defaultValues={{ removeGroupIds: [group.id] }}
                submitButton={false}
                refreshOnSuccess
                className="w-fit!"
            />,
        ] : [group.name]))}
    />
}

/** The heads of the table, which stand while its groups load too. */
export function ledgerAccountGroupsHeader(canRemove: boolean) {
    return canRemove ? ['Gruppe', 'Fjern'] : ['Gruppe']
}
