import { UpdateLedgerAccountSubmitter } from './LedgerAccountSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { PopUpKeyType } from '@/contexts/PopUp'
import type { ExpandedLedgerAccount } from '@/services/ledger/accounts/types'

type Props = {
    ledgerAccount: ExpandedLedgerAccount,
    popUpKey: PopUpKeyType,
}

export default function EditLedgerAccountDetailsForm({ ledgerAccount, popUpKey }: Props) {
    return (
        <Form.Form
            submitter={Submitter.bind(UpdateLedgerAccountSubmitter, {
                params: { ledgerAccountId: ledgerAccount.id },
                authorizerData: { accounts: [ledgerAccount.ownership] },
            })}
            defaultValues={{
                name: ledgerAccount.name ?? '',
                payoutAccountNumber: ledgerAccount.payoutAccountNumber ?? '',
            }}
            title="Rediger konto"
            submitText="Lagre"
            closePopUpOnSuccess={popUpKey}
            refreshOnSuccess
        />
    )
}
