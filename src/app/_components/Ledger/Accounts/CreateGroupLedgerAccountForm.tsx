import { CreateLedgerAccountSubmitter } from './LedgerAccountSubmitters'
import { Form } from '@/components/Form/Form'

// Groups are attached to the account afterwards, from its own detail page
// (LedgerAccountGroupsCard) - not chosen up front here.
export default function CreateGroupLedgerAccountForm() {
    return (
        <Form.Form
            submitter={CreateLedgerAccountSubmitter}
            title="Ny gruppekonto"
            submitText="Opprett konto"
            closePopUpOnSuccess
            refreshOnSuccess
        />
    )
}
