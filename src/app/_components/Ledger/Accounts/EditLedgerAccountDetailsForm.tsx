import { UpdateLedgerAccountSubmitter } from './LedgerAccountSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { ExpandedLedgerAccount } from '@/services/ledger/accounts/types'

type Props = {
    ledgerAccount: ExpandedLedgerAccount,
}

export default function EditLedgerAccountDetailsForm({ ledgerAccount }: Props) {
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
            closePopUpOnSuccess
            refreshOnSuccess
        />
    )
}
