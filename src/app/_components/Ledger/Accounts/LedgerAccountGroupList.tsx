import { UpdateLedgerAccountAsAdminField, UpdateLedgerAccountAsAdminSubmitter } from './ledgerAccountSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { faXmark } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { ExpandedGroup } from '@/services/groups/types'
import type { LedgerAccountOwnership } from '@/services/ledger/accounts/ownership'

type Props = {
    ledgerAccountId: number,
    ownership: LedgerAccountOwnership,
    groups: ExpandedGroup[],
}

export default function LedgerAccountGroupList({ ledgerAccountId, ownership, groups }: Props) {
    return (
        <ul>
            {groups.length > 0 ? groups.map(group => (
                <li key={group.id} className="
                    flex items-center justify-between gap-4 rounded-round border-2 border-solid border-base-content my-2
                    p-4 text-l
                ">
                    <span className="text-base-content">{group.name}</span>
                    <UpdateLedgerAccountAsAdminSubmitter
                        params={{ ledgerAccountId }}
                        authorizerData={{ accounts: [ownership] }}
                        defaultValues={{ removeGroupIds: [group.id] }}
                        submitButton={false}
                        refreshOnSuccess
                        className="flex items-center gap-4 w-auto!"
                    >
                        <UpdateLedgerAccountAsAdminField kind="hidden" name="removeGroupIds" label="Gruppe" />
                        <Form.SubmitError className="m-0 text-s" />
                        <Form.UnstyledSubmitButton aria-label={`Fjern ${group.name}`} className="
                            text-l text-base-content/80 justify-self-end size-[20px] bg-base-100 border-none rounded-full
                            cursor-pointer transition-[background] duration-500 flex justify-center items-center
                            hover:bg-base-200
                        ">
                            <FontAwesomeIcon icon={faXmark} className="text-base-content" />
                        </Form.UnstyledSubmitButton>
                    </UpdateLedgerAccountAsAdminSubmitter>
                </li>
            )) : <li><em>Denne kontoen er ikke knyttet til noen grupper.</em></li>}
        </ul>
    )
}
