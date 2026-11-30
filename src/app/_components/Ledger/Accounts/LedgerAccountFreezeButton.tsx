import {
    UpdateLedgerAccountAsAdminField,
    UpdateLedgerAccountAsAdminSubmitter,
    UpdateLedgerAccountField,
    UpdateLedgerAccountSubmitter,
} from './ledgerAccountSubmitters'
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
            <UpdateLedgerAccountAsAdminSubmitter
                params={params}
                authorizerData={authorizerData}
                defaultValues={{ frozen: false }}
                className={formClassName}
                submitText="Tin konto"
                submitColor="neutral"
                refreshOnSuccess
            >
                <UpdateLedgerAccountAsAdminField kind="hidden" name="frozen" label="Fryst" />
            </UpdateLedgerAccountAsAdminSubmitter>
        )
    }
    return (
        <UpdateLedgerAccountSubmitter
            params={params}
            authorizerData={authorizerData}
            defaultValues={{ frozen: true }}
            className={formClassName}
            submitText="Frys konto"
            submitColor="neutral"
            confirmation={{ confirm: true, text: freezeWarning }}
            refreshOnSuccess
        >
            <UpdateLedgerAccountField kind="hidden" name="frozen" label="Fryst" />
        </UpdateLedgerAccountSubmitter>
    )
}
