import { CreateLedgerAccountSubmitter } from './LedgerAccountSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'
import type { PopUpKeyType } from '@/contexts/PopUp'

type Props = {
    popUpKey: PopUpKeyType,
}

// Groups are attached to the account afterwards, from its own detail page
// (LedgerAccountGroupsCard) - not chosen up front here.
export default function CreateGroupLedgerAccountForm({ popUpKey }: Props) {
    return (
        <Form.Form
            submitter={CreateLedgerAccountSubmitter}
            title="Ny gruppekonto"
            submitText="Opprett konto"
            closePopUpOnSuccess={popUpKey}
            refreshOnSuccess
        />
    )
}
