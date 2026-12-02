import { CreateLedgerAccountField, CreateLedgerAccountSubmitter } from './ledgerAccountSubmitters'
import type { PopUpKeyType } from '@/contexts/PopUp'

type Props = {
    popUpKey: PopUpKeyType,
}

// Groups are attached to the account afterwards, from its own detail page
// (LedgerAccountGroupsCard) - not chosen up front here.
export default function CreateGroupLedgerAccountForm({ popUpKey }: Props) {
    return (
        <CreateLedgerAccountSubmitter
            title="Ny gruppekonto"
            submitText="Opprett konto"
            closePopUpOnSuccess={popUpKey}
            refreshOnSuccess
        >
            <CreateLedgerAccountField kind="string" name="name" label="Navn" />
            <CreateLedgerAccountField kind="string" name="payoutAccountNumber" label="Utbetalingskontonummer" />
        </CreateLedgerAccountSubmitter>
    )
}
