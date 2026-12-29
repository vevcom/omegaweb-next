import { RemoveGroupFromLedgerAccountSubmitter } from './LedgerAccountSubmitters'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { ExpandedGroup } from '@/services/groups/types'
import type { LedgerAccountOwnership } from '@/services/ledger/accounts/ownership'

type Props = {
    ledgerAccountId: number,
    ownership: LedgerAccountOwnership,
    groups: ExpandedGroup[],
}

export default function LedgerAccountGroupList({ ledgerAccountId, ownership, groups }: Props) {
    const pickText = usePickText()

    return (
        <ul>
            {groups.length > 0 ? groups.map(group => (
                <li key={group.id} className="
                    flex items-center justify-between gap-4 rounded-round border-2 border-solid border-base-content my-2
                    p-4 text-l
                ">
                    <span className="text-base-content">{group.name}</span>
                    <Form.Form
                        submitter={Submitter.bind(RemoveGroupFromLedgerAccountSubmitter, {
                            params: { ledgerAccountId },
                            authorizerData: { accounts: [ownership] },
                        })}
                        props={{ groupName: group.name }}
                        defaultValues={{ removeGroupIds: [group.id] }}
                        submitButton={false}
                        refreshOnSuccess
                        className="flex items-center gap-4 w-auto!"
                    />
                </li>
            )) : <li><em>{pickText(texts.noGroups)}</em></li>}
        </ul>
    )
}
