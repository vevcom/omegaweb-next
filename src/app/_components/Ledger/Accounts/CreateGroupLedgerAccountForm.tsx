import { CreateLedgerAccountSubmitter } from './LedgerAccountSubmitters'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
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
            title={texts.newGroupAccount}
            submitText={texts.createAccount}
            closePopUpOnSuccess={popUpKey}
            refreshOnSuccess
        />
    )
}
