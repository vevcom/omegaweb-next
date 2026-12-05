import { FreezeLedgerAccountSubmitter, UnfreezeLedgerAccountSubmitter } from './LedgerAccountSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import type { ExpandedLedgerAccount } from '@/services/ledger/accounts/types'

const freezeWarning = 'Dersom du mistenker at kontoen din er misbrukt, kan du fryse den. ' +
    'Alle transaksjoner knyttet til kontoen blokkeres da, og kun en administrator kan oppheve frysingen. ' +
    'Er du sikker på at du vil fryse kontoen?'

export default function LedgerAccountFreezeButton({
    ledgerAccount,
    className
}: { ledgerAccount: ExpandedLedgerAccount, className?: string }) {
    const params = { ledgerAccountId: ledgerAccount.id }
    const authorizerData = { accounts: [ledgerAccount.ownership] }
    const formClassName = `
        w-fit!
        ${className ?? ''}
    `

    // Freezing is owner-level (update); unfreezing takes LEDGER_ADMIN (updateAsAdmin). Only an
    // admin can undo a freeze, so the owner is warned before doing it.
    if (ledgerAccount.frozen) {
        return (
            <Form.Form
                submitter={UnfreezeLedgerAccountSubmitter}
                params={params}
                authorizerData={authorizerData}
                defaultValues={{ frozen: false }}
                className={formClassName}
                submitText="Tin konto"
                submitColor="neutral"
                refreshOnSuccess
            />
        )
    }
    return (
        <Form.Form
            submitter={FreezeLedgerAccountSubmitter}
            params={params}
            authorizerData={authorizerData}
            defaultValues={{ frozen: true }}
            className={formClassName}
            submitText="Frys konto"
            submitColor="neutral"
            confirmation={{ confirm: true, text: freezeWarning }}
            refreshOnSuccess
        />
    )
}
