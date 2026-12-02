import { UpdateLedgerAccountField, UpdateLedgerAccountSubmitter } from './ledgerAccountSubmitters'
import type { PopUpKeyType } from '@/contexts/PopUp'
import type { ExpandedLedgerAccount } from '@/services/ledger/accounts/types'

type Props = {
    ledgerAccount: ExpandedLedgerAccount,
    popUpKey: PopUpKeyType,
}

export default function EditLedgerAccountDetailsForm({ ledgerAccount, popUpKey }: Props) {
    return (
        <UpdateLedgerAccountSubmitter
            params={{ ledgerAccountId: ledgerAccount.id }}
            authorizerData={{ accounts: [ledgerAccount.ownership] }}
            defaultValues={{
                name: ledgerAccount.name ?? '',
                payoutAccountNumber: ledgerAccount.payoutAccountNumber ?? '',
            }}
            title="Rediger konto"
            submitText="Lagre"
            closePopUpOnSuccess={popUpKey}
            refreshOnSuccess
        >
            <UpdateLedgerAccountField kind="string" name="name" label="Navn" />
            <UpdateLedgerAccountField kind="string" name="payoutAccountNumber" label="Utbetalingskontonummer" />
        </UpdateLedgerAccountSubmitter>
    )
}
