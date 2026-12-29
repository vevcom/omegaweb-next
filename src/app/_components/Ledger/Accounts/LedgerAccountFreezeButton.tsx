import { FreezeLedgerAccountSubmitter, UnfreezeLedgerAccountSubmitter } from './LedgerAccountSubmitters'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { ExpandedLedgerAccount } from '@/services/ledger/accounts/types'

const { freezeWarning } = texts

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
                submitter={Submitter.bind(UnfreezeLedgerAccountSubmitter, { params, authorizerData })}
                defaultValues={{ frozen: false }}
                className={formClassName}
                submitText={texts.unfreezeAccount}
                submitColor="neutral"
                refreshOnSuccess
            />
        )
    }
    return (
        <Form.Form
            submitter={Submitter.bind(FreezeLedgerAccountSubmitter, { params, authorizerData })}
            defaultValues={{ frozen: true }}
            className={formClassName}
            submitText={texts.freezeAccount}
            submitColor="neutral"
            confirmation={{ confirm: true, text: freezeWarning }}
            refreshOnSuccess
        />
    )
}
