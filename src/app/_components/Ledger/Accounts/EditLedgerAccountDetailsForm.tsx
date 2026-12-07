import { UpdateLedgerAccountSubmitter } from './LedgerAccountSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'
import type { PopUpKeyType } from '@/contexts/PopUp'
import type { ExpandedLedgerAccount } from '@/services/ledger/accounts/types'

type Props = {
    ledgerAccount: ExpandedLedgerAccount,
    popUpKey: PopUpKeyType,
}

export default function EditLedgerAccountDetailsForm({ ledgerAccount, popUpKey }: Props) {
    return (
        <Form.Form
            submitter={Form.bind(UpdateLedgerAccountSubmitter, {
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
